/**
 * @file loop.js
 * @brief Observation loops of the radial transform: circles and splines in space, and their samples.
 */
import * as THREE from 'three';

/**
 * @brief Circle in the plane through a center orthogonal to a normal, with t in [0, 1] proportional to arc length.
 *        It starts on the coordinate axis least aligned with the normal (+X for a horizontal circle) and turns counterclockwise seen from the normal's tip.
 */
export class CircleCurve extends THREE.Curve {
    /**
     * @param center Center, as [x, y, z].
     * @param radius Radius.
     * @param normal Normal of the plane of the circle, as [x, y, z].
     */
    constructor(center, radius, normal) {
        super();
        this.center = new THREE.Vector3(...center);
        this.radius = radius;
        const n = new THREE.Vector3(...normal).normalize();
        const a = Math.abs(n.x), b = Math.abs(n.y), c = Math.abs(n.z);
        const axis = a <= b && a <= c ? new THREE.Vector3(1, 0, 0)
            : b <= c ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
        this.u = axis.addScaledVector(n, -axis.dot(n)).normalize();
        this.v = new THREE.Vector3().crossVectors(n, this.u);
    }

    /** @brief The point at t in [0, 1], written into target. */
    getPoint(t, target = new THREE.Vector3()) {
        const angle = 2 * Math.PI * t;
        return target.copy(this.center)
            .addScaledVector(this.u, this.radius * Math.cos(angle))
            .addScaledVector(this.v, this.radius * Math.sin(angle));
    }

    /** @brief Same as getPoint(): t is already proportional to arc length. */
    getPointAt(u, target) {
        return this.getPoint(u, target);
    }
}

/**
 * @brief Smooth loop through points: a centripetal Catmull-Rom spline.
 * @param points The points, as [x, y, z].
 * @param closed Whether the loop is closed; a last point equal to the first is then dropped.
 * @return The curve, a THREE.CatmullRomCurve3.
 */
export function splineCurve(points, closed) {
    const pts = points.map(p => new THREE.Vector3(...p));
    // A closed loop listed with its first point repeated at the end
    if (closed && pts.length > 3 && pts[0].equals(pts.at(-1))) pts.pop();
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
    curve.arcLengthDivisions = Math.max(200, 10 * pts.length);
    return curve;
}

/**
 * @brief Points spaced uniformly by arc length along a loop.
 * @param curve The loop.
 * @param n Number of points.
 * @param closed Whether the loop is closed; the points of an open arc include both ends.
 * @return The n points, as THREE.Vector3.
 */
export function sampleLoop(curve, n, closed) {
    const centers = [];
    for (let i = 0; i < n; i++) centers.push(curve.getPointAt(closed ? i / n : i / (n - 1)));
    return centers;
}
