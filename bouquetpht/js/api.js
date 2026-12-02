/**
 * @file api.js
 * @brief Requests to the computation server (server/), which computes the vineyards and the PHT sets.
 */

/**
 * @brief URL of the server.
 *        Empty for the page's own origin, as the server also serves the page; set it (e.g. to 'http://localhost:7860') when the page is hosted elsewhere.
 */
export const PERSISTENCE_API_URL = '';

/** @brief How to start the server, shown when it cannot be reached. */
export const SERVER_HINT = 'Start it with "cd server && make && ./server" and open http://localhost:7860';

/**
 * @brief Checks whether the server is running.
 * @return Whether GET /health succeeds.
 */
export async function checkServer() {
    try {
        return (await fetch(`${PERSISTENCE_API_URL}/health`)).ok;
    } catch {
        return false;
    }
}

/**
 * @brief Extended persistence of a function on the complex at every frame of a loop.
 * @param complex The simplicial complex (vertex positions and simplices).
 * @param frames `{ centers }`: the squared distance from each center (radial transform), or `{ directions }`: the height x -> <x, v> in each direction v (PHT).
 * @return The pairs bucketed by kind and homology dimension (ord0, rel0, ext0, ord1, ...), each `{ birth, death, centerIdx }` with centerIdx the index of the frame, and `minValue`, `maxValue`, the range of the function.
 */
export async function computeVineyardAPI(complex, { centers, directions }) {
    const xyz = points => points.flatMap(p => [p.x, p.y, p.z]);
    const body = { vertices: Array.from(complex.positions), simplices: complex.simplices };
    if (directions) Object.assign(body, { function: 'height', directions: xyz(directions) });
    else Object.assign(body, { function: 'radial', centers: xyz(centers), use_squared_distance: true });
    return post('vineyard', body);
}

/**
 * @brief Inflection set of the heights on a surface: the parabolic curve (K = 0) and its Gauss image.
 * @param complex The surface (the triangles of the complex).
 * @param options `method`: 'jet' for normals and curvature by jet fitting, on `rings` rings of neighbours with jets of degree `degree`, or 'jets' for the exact sets of the jet blend.
 *                The jet blend blends the jets with weights reaching `support` average edge lengths.
 *                `implicit`: the implicit preset the mesh lies on, if any, whose exact curves are then traced.
 * @return `{ points, normals, segments, vertices, negative, skipped }`: the parabolic curve as segments (6 numbers each) and the unit normals at their ends; the inflection set is +-normals.
 *         For exact curves also `curves`, their number, and `dropped`, the crossings with no exact point nearby.
 */
export async function computeInflectionAPI(complex, { method, rings, degree, implicit, support }) {
    return post('inflection', { vertices: Array.from(complex.positions), simplices: complex.simplices, method, rings, degree, implicit, support });
}

/**
 * @brief Simultaneity set of the heights on a surface: the directions in which two critical points have the same height.
 * @param complex The surface (the triangles of the complex).
 * @param options As for computeInflectionAPI().
 * @return `{ directions, first, second, segments, folds, vertices }`, with 6 numbers per segment in each array.
 *         A segment of `directions` is a piece of the simultaneity set on the sphere (drawn with its antipode), and those of `first` and `second` the matching pieces of the two contact curves on the surface.
 *         For exact curves also `curves` and `dropped`, the crossings with no exact pair nearby.
 */
export async function computeSimultaneityAPI(complex, { method, rings, degree, implicit, support }) {
    return post('simultaneity', { vertices: Array.from(complex.positions), simplices: complex.simplices, method, rings, degree, implicit, support });
}

/**
 * @brief A finer mesh of a loaded surface.
 * @param complex The surface (the triangles of the complex).
 * @param steps Number of steps, each about 4 times the triangles.
 * @param scheme 'midpoint' (each triangle into four, the vertices moved onto the jet blend) or 'isotropic' (the mesh remeshed by CGAL).
 * @param options `rings`, `degree` and `support` of the jet blend.
 * @return `{ vertices, simplices, unprojected }`, with `unprojected` the number of vertices that could not be moved onto the jet blend.
 */
export async function subdivideAPI(complex, steps, scheme, { rings, degree, support }) {
    return post('subdivide', { vertices: Array.from(complex.positions), simplices: complex.simplices, steps, scheme, rings, degree, support });
}

/**
 * @brief Mesh of an implicit surface preset.
 * @param surface Name of the preset.
 * @param level Mesh level, 3 to 6; each level has about 4 times the triangles.
 * @return `{ vertices: [x, y, z, ...], simplices: [[a, b, c], ...] }`.
 */
export async function implicitMeshAPI(surface, level) {
    return post('implicit', { surface, level });
}

/**
 * @brief POSTs a JSON request to the server.
 * @param path Endpoint, without the leading slash.
 * @param body The request.
 * @return The JSON response.
 *         Throws an Error with the server's message if the request fails.
 */
async function post(path, body) {
    let response;
    try {
        response = await fetch(`${PERSISTENCE_API_URL}/${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
    } catch {
        throw new Error(`Cannot reach the persistence server. ${SERVER_HINT}.`);
    }
    if (!response.ok) {
        let message;
        try {
            message = (await response.json()).error;
        } catch {
            // Not the persistence server (e.g. the page is served by another web server)
            message = `${response.statusText || 'no persistence server here'}. ${SERVER_HINT}`;
        }
        throw new Error(`Server error ${response.status}: ${message}`);
    }
    return response.json();
}
