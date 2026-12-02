/**
 * @file state.js
 * @brief The global state of the app, shared by the scripts that index.html loads in order.
 */

/** @brief A point, or a vector, of the plane. */
class Point {
    constructor(x, y) { this.x = x; this.y = y; }
    add(o) { return new Point(this.x + o.x, this.y + o.y); }
    sub(o) { return new Point(this.x - o.x, this.y - o.y); }
    mult(s) { return new Point(this.x * s, this.y * s); }
    dot(o) { return this.x * o.x + this.y * o.y; }
    norm() { return Math.sqrt(this.x * this.x + this.y * this.y); }
    normalize() { const n = this.norm(); return n < 1e-15 ? new Point(0,0) : this.mult(1/n); }
}

// ========== API Configuration ==========
/** @brief URL of the server: the page's own origin, as the server (server/) also serves the page. */
const PERSISTENCE_API_URL = window.location.origin;

// ========== Global State ==========
/** @brief Number of samples of the splines, shared among the curves. */
const SAMPLING_DENSITY = 20000;
/** @brief Largest radius of a circle of the symmetry set. */
const LAMBDA_MAX = 10000.0;
/** @brief Largest radius of curvature of a point of the focal set, and largest circle drawn by the animations. */
const R_MAX = 100000.0;

/** @brief The curves, as the lists of points their splines pass through, whether each is open, and the index of the one edited. */
let curves = [[]];
let curveOpen = [false]; // parallel to curves; true = non-closed (open) curve. Default: closed.
let activeCurveIdx = 0;

/** @brief The samples of the splines, their symmetry set and focal set, and the step between the samples used for the symmetry set (1 to 5). */
let cachedCurveData = null;
let cachedSSData = null;
let cachedFocalData = null;
let ssStepSize = 5;

/** @brief The point dragged, hovered and selected, and the view: its offset and its scale (pixels per unit). */
let dragInfo = null;
let hoverInfo = null;
let selectedInfo = null;
let view = { x: 0, y: 0, scale: 50 };

let isInteractionActive = false;
let interactionType = null;
let mouseStart = { x: 0, y: 0 };
let viewStart = { x: 0, y: 0 };

/** @brief The undo history, at most MAX_HISTORY states. */
const MAX_HISTORY = 50;
let historyStack = [];

/** @brief The vineyard: its center and radius (circular loop), its number of samples and centers, and the computed diagrams. */
let vineyardMode = false;
let vineyardCenter = null;
let vineyardRadius = 1.0;
let vineyardSamples = 64;
let vineyardCenters = [];
let vineyardData = null;
let vineyardAnimIdx = 0;
let vineyardAnimPlaying = false;
let currentPersistence = null;
let vineyardMaxVal = 1;
let vineyardDragging = false;

/** @brief The kind of observation loop, and the custom loop: a spline through points placed by the user, closed or open. */
let vineyardLoopType = 'circular'; // 'circular' or 'custom'
let customLoopMode = false;
let customLoopPoints = []; // Control points for the custom loop spline
let customLoopOpen = false; // true = open arc, false = closed loop (mirrors curveOpen)
let customLoopDragIdx = -1;
let customLoopHoverIdx = -1;

/** @brief The animations along the focal set and the symmetry set. */
let focalAnimPlaying = false;
let focalAnimIdx = 0;

let ssAnimPlaying = false;
let ssAnimIdx = 0;

/** @brief The radius sweep: the vineyards of circles of radius radiusStart to radiusEnd, in radiusSteps steps. */
let radiusSweepData = null;
let radiusSweepPlaying = false;
let radiusSweepIdx = 0;
let radiusStart = 0.5;
let radiusEnd = 5.0;
let radiusSteps = 30;

/**
 * @brief The spline sweep: the vineyards along the custom loop as it is deformed from a captured start shape to an end shape.
 *        splineStartPts and splineEndPts are snapshots of its control points, blended at each step.
 */
let splineStartPts = null;
let splineStartOpen = false;
let splineEndPts = null;
let splineEndOpen = false;
let splineSweepSteps = 20;
let splineSweepData = null;
let splineSweepIdx = 0;
let splineSweepPlaying = false;

/** @brief Whether the curve was read from a CSV file, and cannot be edited. */
let fixedCurveMode = false;

/** @brief The canvas and its 2D context. */
const canvas = document.getElementById('mainCanvas');
const ctx = canvas.getContext('2d');

