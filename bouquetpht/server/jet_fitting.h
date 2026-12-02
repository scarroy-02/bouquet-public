/**
 * @file jet_fitting.h
 * @brief Jet fitting at the vertices of a mesh, with the code of CGAL's example Mesh_estimation.cpp (../curvature_stability/jet_fitting_example.h).
 */
#pragma once

#include "surface.h"

#include "jet_fitting_example.h"

#include <vector>

/**
 * @brief Jet fitting at every vertex, as in CGAL's example, on the request's "rings" rings of neighbours, with a jet and a Monge form of degree "degree".
 * @throws std::invalid_argument on bad input.
 */
std::vector<JetResult> fit_jets(const Mesh& mesh, const nlohmann::json& data);
