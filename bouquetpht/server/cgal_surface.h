/**
 * @file cgal_surface.h
 * @brief The PHT sets of a triangulated surface, and finer meshes of it, with CGAL.
 */
#pragma once

#include <nlohmann/json.hpp>

/**
 * @brief Inflection set of the heights x -> <x, v> on a surface (the PHT analogue of the focal set): the directions v with a degenerate critical point.
 *        These are +-N(p) for the points p of the parabolic curve, where the Gaussian curvature K vanishes.
 *
 * K and the normals are estimated by jet fitting ("method": "jet").
 * They are exact on the jet blend of the mesh ("jets", implicit.h), onto which the vertices are first moved, and on the implicit preset the mesh lies on ("implicit").
 * On an exact surface, the ends of the segments are moved onto the exact curve by Newton's method, and the curves through them are traced.
 * @param data `{"vertices": [x,y,z,...], "simplices": [[a,b,c], ...], "method", "rings", "degree", "support", "implicit"}`.
 *             `rings`: the rings of neighbours fitted (0: the fewest giving enough points; default 3); `degree`: that of the jets (2 to 4; default 2).
 *             `support`: the reach of the jet blend's weights, in average edge lengths (default 4); `implicit`: the name of the preset.
 * @return `{"points", "normals", "segments", "vertices", "negative", "skipped", "dropped", "curves", "unprojected"}`.
 *         The parabolic curve as segments (6 numbers each), with the unit normals at their ends; the numbers of segments, of vertices, of those with K < 0, and of those jet fitting skipped.
 *         On an exact surface, also the ends where Newton's method did not converge, the curves traced, and the vertices that could not be moved onto the jet blend.
 * @throws std::invalid_argument on bad input.
 */
nlohmann::json inflection_set(const nlohmann::json& data);

/**
 * @brief Simultaneity set of the heights on a surface (the PHT analogue of the symmetry set): the directions v in which two critical points have the same height.
 *        These are the normals of the planes tangent to the surface at two points.
 * @param data As for inflection_set().
 * @return `{"directions", "first", "second", "segments", "folds", "vertices", "dropped", "curves", "unprojected"}`, with 6 numbers per segment in each array.
 *         A segment of "directions" is a piece of the simultaneity set on S^2 (one of +-v), and those of "first" and "second" the two matching pieces of contact points on the surface.
 *         "folds" counts the crossings dropped because the two triangles are within 3 average edge lengths (the image folds there); the others as for inflection_set().
 * @throws std::invalid_argument on bad input, or past 100,000 segments.
 */
nlohmann::json simultaneity_set(const nlohmann::json& data);

/**
 * @brief A finer mesh of a surface.
 *        "midpoint" (the default scheme): `steps` midpoint subdivisions of the mesh (each triangle into four), with every vertex moved onto its jet blend.
 *        "isotropic": the mesh itself remeshed by CGAL's isotropic remeshing, as fine as `steps` midpoint subdivisions, keeping its sharp edges and boundary (no jet blend).
 * @param data `{"vertices", "simplices", "steps" (1 to 3), "scheme", "rings", "degree", "support"}`, the jet blend's settings as for inflection_set().
 * @return `{"vertices": [x,y,z,...], "simplices": [[a,b,c], ...], "unprojected": n}`, n the number of vertices that could not be moved onto the jet blend.
 * @throws std::invalid_argument on bad input.
 */
nlohmann::json subdivide(const nlohmann::json& data);
