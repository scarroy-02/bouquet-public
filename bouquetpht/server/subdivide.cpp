/**
 * @file subdivide.cpp
 * @brief Finer meshes of a surface (cgal_surface.h): midpoint subdivisions moved onto its jet blend, or CGAL's isotropic remeshing of the mesh itself.
 */

#include "cgal_surface.h"
#include "surface.h"

#include <CGAL/Polygon_mesh_processing/detect_features.h>
#include <CGAL/Polygon_mesh_processing/remesh.h>
#include <CGAL/Subdivision_method_3/subdivision_methods_3.h>

#include <array>
#include <stdexcept>
#include <string>
#include <vector>

namespace {

/**
 * @brief Remeshes the mesh on itself with CGAL's isotropic remeshing (after Botsch and Kobbelt, 2004).
 *        Edges are split, collapsed and flipped towards length `target`, then relaxed tangentially, with every new or moved vertex projected back onto the input mesh.
 *        The sharp edges (faces meeting at more than 45 degrees) and the boundary stay polylines on the input, with their corners kept.
 */
void isotropic_remesh(Mesh& mesh, double target) {
  auto sharp = get(CGAL::edge_is_feature, mesh);
  PMP::detect_sharp_edges(mesh, 45, sharp);
  PMP::isotropic_remeshing(faces(mesh), target, mesh,
                           CGAL::parameters::number_of_iterations(3).edge_is_constrained_map(sharp));
  mesh.collect_garbage();  // contiguous vertex indices
}

}  // namespace

nlohmann::json subdivide(const nlohmann::json& data) {
  const int steps = data.value("steps", 1);
  if (steps < 1 || steps > 3) throw std::invalid_argument("steps: expected 1 to 3");
  const std::string scheme = data.value("scheme", "midpoint");
  if (scheme != "midpoint" && scheme != "isotropic")
    throw std::invalid_argument("scheme: expected \"midpoint\" or \"isotropic\"");
  Mesh mesh = read_surface(data);
  // The isotropic scheme stays on the mesh itself, with no fitted surface: for meshes whose triangles are too poorly shaped, or whose edges too sharp, for a good fit.
  // Edges of h / 2^steps (h the mean edge length) give about as many triangles as `steps` midpoint subdivisions.
  const bool fit = scheme != "isotropic";
  if (!fit) isotropic_remesh(mesh, PMP::average_edge_length(mesh) / (1 << steps));
  double reach = 0;
  const auto surface = fit ? fitted_surface(mesh, data, reach) : nullptr;
  // Each midpoint step splits every triangle into four at the midpoints of its edges, the old vertices staying where they are: CGAL's Loop subdivision with the geometry unchanged (its Linear_mask_3, not Loop's averaging).
  // The jet blend was fitted above, to the mesh as read
  if (scheme == "midpoint")
    CGAL::Subdivision_method_3::Loop_subdivision(
        mesh, CGAL::parameters::number_of_iterations(steps).do_not_modify_geometry(true));
  std::vector<Eigen::Vector3d> points;
  for (vertex_descriptor v : vertices(mesh)) points.emplace_back(mesh.point(v).x(), mesh.point(v).y(), mesh.point(v).z());
  std::vector<std::array<std::size_t, 3>> triangles;
  for (auto f : faces(mesh)) {
    std::array<std::size_t, 3> t;
    int k = 0;
    for (auto u : vertices_around_face(halfedge(f, mesh), mesh)) t[k++] = u;
    triangles.push_back(t);
  }
  // Every vertex onto the fitted surface, if any (one that cannot be stays where it is)
  std::size_t unprojected = 0;
  if (surface)
    for (Eigen::Vector3d& p : points) {
      Eigen::Vector3d x = p;
      if (project_onto(*surface, reach, x)) p = x;
      else ++unprojected;
    }
  std::vector<double> xyz;
  for (const Eigen::Vector3d& p : points) xyz.insert(xyz.end(), {p[0], p[1], p[2]});
  return {{"vertices", xyz}, {"simplices", triangles}, {"unprojected", unprojected}};
}
