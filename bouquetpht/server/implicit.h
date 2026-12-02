/**
 * @file implicit.h
 * @brief Implicit surfaces F(x) = 0, F < 0 inside, with exact derivatives: the presets, and the jet blend of a mesh.
 *        Their normals and curvature are computed from F instead of being estimated.
 */
#pragma once

#include <array>
#include <functional>
#include <memory>
#include <string>
#include <vector>

#include <nlohmann/json.hpp>

/** @brief F, its gradient and its Hessian at a point. */
struct Derivatives {
  double f;
  std::array<double, 3> g;
  std::array<std::array<double, 3>, 3> H;
};

/** @brief An implicit surface: its name, the radius of a ball about the origin that contains it, and F. */
struct ImplicitSurface {
  std::string name;
  double radius;  // the surface lies in the ball of this radius about the origin
  std::function<Derivatives(double x, double y, double z)> eval;
};

/** @brief The implicit preset with this name, or nullptr. */
const ImplicitSurface* find_implicit(const std::string& name);

/** @brief Gaussian curvature of the level set through the point: K = g^T adj(H) g / |g|^4 (Goldman 2005). */
double gaussian_curvature(const Derivatives& d);

/**
 * @brief Mesh of an implicit preset, by CGAL's Mesh_3 (the surface only, its vertices on it).
 * @param data `{"surface": name, "level": 3 to 6}`; each level has about 4 times the triangles.
 * @return `{"vertices": [x,y,z,...], "simplices": [[a,b,c], ...]}`.
 * @throws std::invalid_argument on bad input.
 */
nlohmann::json implicit_mesh(const nlohmann::json& data);

/**
 * @brief A local fit at a point: the surface z = J(x, y) in the orthonormal frame (origin; d1, d2, n).
 *        J is given by its Monge coefficients k1, k2, b0..b3, c0..c4, in the order of CGAL's Monge_via_jet_fitting.
 *        J = (k1 x^2 + k2 y^2)/2 + (b0 x^3 + 3 b1 x^2 y + 3 b2 x y^2 + b3 y^3)/6 + (c0 x^4 + 4 c1 x^3 y + 6 c2 x^2 y^2 + 4 c3 x y^3 + c4 y^4)/24.
 *        Fewer coefficients mean a lower degree.
 */
struct LocalJet {
  std::array<double, 3> origin, d1, d2, n;
  std::vector<double> coefficients;
  double radius;  // of the fit's weight
};

/**
 * @brief The jet blend: the implicit surface blending local fits by a partition of unity (Ohtake et al., "Multi-level partition of unity implicits", 2003).
 *        F(x) = sum w_i(x) g_i(x) / sum w_i(x), with g_i(x) = z - J_i(x, y) in the frame of fit i, and the compactly supported weights w_i(x) = (1 - |x - o_i|^2/R_i^2)^5, R_i the fit's radius.
 *        Where the total weight is under a fifth of its median at the origins (away from the surface), F is NaN.
 * @throws std::invalid_argument if there are no fits.
 */
std::shared_ptr<const ImplicitSurface> make_blended_surface(const std::vector<LocalJet>& fits);
