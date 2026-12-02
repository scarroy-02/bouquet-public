/**
 * @file animations.js
 * @brief The animations along the focal set and the symmetry set, and the radius and spline sweeps of the vineyard.
 */

// ========== Focal Animation ==========
/** @brief Stops the focal set animation, and rewinds it. */
function stopFocalAnim() {
    focalAnimPlaying = false;
    focalAnimIdx = 0;
    document.getElementById('focalPlayBtn').innerText = '▶';
    document.getElementById('focalPlayBtn').style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
    document.getElementById('focalAnimSlider').value = 0;
    draw();
}

/** @brief Advances the focal set animation along the samples of the curves, 15 samples per frame. */
function focalAnimLoop() {
    if (!focalAnimPlaying || !cachedCurveData || cachedCurveData.length === 0) return;
    
    focalAnimIdx = (focalAnimIdx + 15) % cachedCurveData.length;
    const pct = focalAnimIdx / cachedCurveData.length;
    document.getElementById('focalAnimSlider').value = Math.floor(pct * 1000);
    
    draw();
    requestAnimationFrame(focalAnimLoop);
}

document.getElementById('focalPlayBtn').addEventListener('click', () => {
    if (!cachedCurveData || cachedCurveData.length === 0) return;
    
    focalAnimPlaying = !focalAnimPlaying;
    const btn = document.getElementById('focalPlayBtn');
    
    if (focalAnimPlaying) {
        btn.innerText = '⏸';
        btn.style.background = 'linear-gradient(135deg, #dc2626, #ef4444)';
        focalAnimLoop();
    } else {
        btn.innerText = '▶';
        btn.style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
    }
});

document.getElementById('focalStopBtn').addEventListener('click', stopFocalAnim);

document.getElementById('focalAnimSlider').addEventListener('input', e => {
    if (!cachedCurveData || cachedCurveData.length === 0) return;
    const pct = parseFloat(e.target.value) / 1000;
    focalAnimIdx = Math.floor(pct * (cachedCurveData.length - 1));
    draw();
});

// ========== Symmetry Set Animation ==========
/** @brief Stops the symmetry set animation, and rewinds it. */
function stopSSAnim() {
    ssAnimPlaying = false;
    ssAnimIdx = 0;
    document.getElementById('ssPlayBtn').innerText = '▶';
    document.getElementById('ssPlayBtn').style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    document.getElementById('ssAnimSlider').value = 0;
    draw();
}

/** @brief The order in which the symmetry set animation visits the points of the symmetry set. */
let sortedSSIndices = null;

/** @brief Orders the points of the symmetry set along its branches, or else by nearest neighbours. */
function buildSortedSSIndices() {
    if (!cachedSSData || cachedSSData.length === 0) { sortedSSIndices = null; return; }

    // Fast path: walk the already-ordered branches.
    if (cachedSSData.branches && cachedSSData.branches.length > 0) {
        const ptToIdx = new Map();
        for (let i = 0; i < cachedSSData.length; i++) ptToIdx.set(cachedSSData[i], i);
        const order = [];
        for (const br of cachedSSData.branches) {
            for (const p of br) {
                const i = ptToIdx.get(p);
                if (i !== undefined) order.push(i);
            }
        }
        sortedSSIndices = order;
        return;
    }

    // Fallback: nearest-neighbor (old behaviour)
    const n = cachedSSData.length;
    const used = new Uint8Array(n);
    const order = new Array(n);
    order[0] = 0; used[0] = 1;
    for (let k = 1; k < n; k++) {
        const prev = order[k - 1];
        const px = cachedSSData[prev].x, py = cachedSSData[prev].y;
        let bestDist = Infinity, bestIdx = 0;
        for (let j = 0; j < n; j++) {
            if (used[j]) continue;
            const dx = cachedSSData[j].x - px, dy = cachedSSData[j].y - py;
            const d = dx * dx + dy * dy;
            if (d < bestDist) { bestDist = d; bestIdx = j; }
        }
        order[k] = bestIdx; used[bestIdx] = 1;
    }
    sortedSSIndices = order;
}

/** @brief Advances the symmetry set animation, 5 points per frame. */
function ssAnimLoop() {
    if (!ssAnimPlaying || !cachedSSData || cachedSSData.length === 0) return;
    if (!sortedSSIndices || sortedSSIndices.length !== cachedSSData.length) buildSortedSSIndices();

    ssAnimIdx = (ssAnimIdx + 5) % sortedSSIndices.length;
    const pct = ssAnimIdx / sortedSSIndices.length;
    document.getElementById('ssAnimSlider').value = Math.floor(pct * 1000);

    draw();
    requestAnimationFrame(ssAnimLoop);
}

document.getElementById('ssPlayBtn').addEventListener('click', () => {
    if (!cachedSSData || cachedSSData.length === 0) return;

    ssAnimPlaying = !ssAnimPlaying;
    const btn = document.getElementById('ssPlayBtn');

    if (ssAnimPlaying) {
        btn.innerText = '⏸';
        btn.style.background = 'linear-gradient(135deg, #dc2626, #ef4444)';
        ssAnimLoop();
    } else {
        btn.innerText = '▶';
        btn.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    }
});

document.getElementById('ssStopBtn').addEventListener('click', stopSSAnim);

document.getElementById('ssAnimSlider').addEventListener('input', e => {
    if (!cachedSSData || cachedSSData.length === 0) return;
    if (!sortedSSIndices) buildSortedSSIndices();
    const pct = parseFloat(e.target.value) / 1000;
    ssAnimIdx = Math.floor(pct * (sortedSSIndices.length - 1));
    draw();
});

// ========== Radius Sweep ==========
/** @brief Computes the radius sweep: the vineyards of the circles about vineyardCenter of radii radiusStart to radiusEnd, in radiusSteps steps. */
async function computeRadiusSweep() {
    if (!vineyardCenter || !cachedCurveData || cachedCurveData.length === 0) {
        updateStatus('Need curve and center!');
        return;
    }
    
    if (!PERSISTENCE_API_URL) {
        updateStatus('Error: PERSISTENCE_API_URL not set!');
        return;
    }
    
    updateStatus('Computing sweep via API...');
    
    const radii = [];
    for (let i = 0; i <= radiusSteps; i++) {
        radii.push(radiusStart + (radiusEnd - radiusStart) * (i / radiusSteps));
    }
    
    radiusSweepData = {
        radii: radii,
        vineyards: [],
        infinityY: 0
    };
    
    let globalInfinityY = 0;
    
    try {
        for (let rIdx = 0; rIdx < radii.length; rIdx++) {
            const r = radii[rIdx];
            
            // Generate centers for this radius
            const centers = [];
            for (let i = 0; i < vineyardSamples; i++) {
                const theta = (i / vineyardSamples) * Math.PI * 2;
                centers.push(new Point(
                    vineyardCenter.x + r * Math.cos(theta),
                    vineyardCenter.y + r * Math.sin(theta)
                ));
            }
            
            // Call API
            const apiResult = await computeVineyardAPI(centers, cachedCurveData);
            
            const infinityY = apiResult.infinityY;
            
            const processEntries = (entries, type) => {
                return (entries || []).map(e => ({
                    birth: e.birth,
                    death: e.death,
                    centerIdx: e.centerIdx,
                    isInfinite: e.isInfinite || false,
                    type: type
                }));
            };
            
            const ord0 = processEntries(apiResult.ord0, 'ord');
            const rel0 = processEntries(apiResult.rel0, 'rel');
            const ext0 = processEntries(apiResult.ext0, 'ext');
            const ord1 = processEntries(apiResult.ord1, 'ord');
            const rel1 = processEntries(apiResult.rel1, 'rel');
            const ext1 = processEntries(apiResult.ext1, 'ext');
            
            const vineyard = {
                h0: [...ord0, ...rel0, ...ext0],
                h1: [...ord1, ...rel1, ...ext1],
                ord0, rel0, ext0, ord1, rel1, ext1,
                centers: centers,
                infinityY: infinityY,
                radius: r
            };
            
            radiusSweepData.vineyards.push(vineyard);
            
            if (infinityY > globalInfinityY) {
                globalInfinityY = infinityY;
            }
            
            if (rIdx % 3 === 0) {
                updateStatus(`Sweep ${Math.round((rIdx / radii.length) * 100)}%`);
            }
        }
        
        radiusSweepData.infinityY = globalInfinityY;
        vineyardMaxVal = globalInfinityY;
        
        updateStatus(`Sweep done! ${radii.length} vineyards`);
        
        radiusSweepIdx = 0;
        updateRadiusSweepDisplay();
        
        // Only show vineyard panel for radius sweep (not persistence diagram)
        document.getElementById('vineyardPanel').classList.add('active');
        document.getElementById('showVineyardPlot').checked = true;
        // Hide persistence panel during radius sweep
        document.getElementById('persistencePanel').classList.remove('active');
        document.getElementById('showPD').checked = false;
        
        draw();
        
    } catch (err) {
        console.error('API error:', err);
        updateStatus(`Error: ${err.message}`);
    }
}

/** @brief Shows the current step of the radius sweep: its circle, its centers and its vineyard. */
function updateRadiusSweepDisplay() {
    if (!radiusSweepData || !radiusSweepData.vineyards[radiusSweepIdx]) return;
    
    const currentVineyard = radiusSweepData.vineyards[radiusSweepIdx];
    const r = currentVineyard.radius;
    
    document.getElementById('currentSweepRadius').innerText = `R: ${r.toFixed(2)}`;
    
    vineyardRadius = r;
    document.getElementById('vineyardRadius').value = r.toFixed(2);
    
    vineyardCenters = currentVineyard.centers;
    
    vineyardData = {
        h0: currentVineyard.h0,
        h1: currentVineyard.h1,
        ord0: currentVineyard.ord0,
        rel0: currentVineyard.rel0,
        ext0: currentVineyard.ext0,
        ord1: currentVineyard.ord1,
        rel1: currentVineyard.rel1,
        ext1: currentVineyard.ext1,
        infinityY: currentVineyard.infinityY
    };
    vineyardMaxVal = currentVineyard.infinityY;
    
    updateRadiusSweepVineyardPlot();
    // Don't update persistence diagram during radius sweep - only vineyard changes
}

/**
 * @brief Draws the vineyard of a step of a sweep (radius or spline sweep), in place, keeping the camera, so that playing a sweep never resets the view.
 * @param v The vineyard of the step.
 * @param maxVal The largest value on the axes, the same for every step.
 * @param titleText The title: the radius or the t of the step.
 * @param titleColor The color of the title.
 */
function renderSweepVineyardPlot(v, maxVal, titleText, titleColor) {
    const mk = (arr, name, size, color, symbol) => ({
        x: (arr || []).map(d => d.birth),
        y: (arr || []).map(d => d.death),
        z: (arr || []).map(d => d.centerIdx),
        mode: "markers",
        type: "scatter3d",
        name: name,
        marker: symbol
            ? { size: size, color: color, opacity: 0.7, symbol: symbol }
            : { size: size, color: color, opacity: 0.7 }
    });

    const traceOrd0 = mk(v.ord0, "Ord H₀", 3, "#ef4444", null);
    const traceRel0 = mk(v.rel0, "Rel H₀", 2.1, "#f97316", "square");
    const traceExt0 = mk(v.ext0, "Ext H₀", 2.1, "#eab308", "diamond");
    const traceOrd1 = mk(v.ord1, "Ord H₁", 3, "#3b82f6", null);
    const traceRel1 = mk(v.rel1, "Rel H₁", 2.1, "#06b6d4", "square");
    const traceExt1 = mk(v.ext1, "Ext H₁", 2.1, "#a855f7", "diamond");

    const diagPoints = {
        x: [0, maxVal, maxVal, 0],
        y: [0, maxVal, maxVal, 0],
        z: [0, 0, vineyardSamples - 1, vineyardSamples - 1],
        i: [0, 0],
        j: [1, 2],
        k: [2, 3],
        type: "mesh3d",
        name: "Diagonal",
        color: "rgba(100,100,100,0.1)",
        showscale: false,
        hoverinfo: "skip"
    };

    // Preserve the user's current 3D camera so the sweep animation does not reset the view.
    const gd = document.getElementById("vineyardPlot");
    const savedCamera = (gd && gd.layout && gd.layout.scene && gd.layout.scene.camera)
        ? gd.layout.scene.camera
        : { eye: { x: 1.6, y: 1.6, z: 1.0 } };

    const layout = {
        scene: {
            xaxis: { title: { text: "Birth", font: { size: 10 } }, color: "#888", gridcolor: "#333", range: [0, maxVal], showspikes: false },
            yaxis: { title: { text: "Death", font: { size: 10 } }, color: "#888", gridcolor: "#333", range: [0, maxVal], showspikes: false },
            zaxis: { title: { text: "Time", font: { size: 10 } }, color: "#888", gridcolor: "#333", range: [0, vineyardSamples - 1], showspikes: false },
            bgcolor: "rgba(0,0,0,0)",
            camera: savedCamera,
            aspectmode: "cube"
        },
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        margin: { l: 0, r: 0, t: 20, b: 0 },
        showlegend: false,
        title: { text: titleText, font: { color: titleColor || "#c084fc", size: 11 }, x: 0.5 }
    };

    // react() updates in place (preserves the camera); newPlot() would re-init and snap the view back.
    Plotly.react("vineyardPlot", [diagPoints, traceOrd0, traceRel0, traceExt0, traceOrd1, traceRel1, traceExt1], layout, { displayModeBar: false, responsive: true });
}

/** @brief Draws the vineyard of the current step of the radius sweep. */
function updateRadiusSweepVineyardPlot() {
    if (!radiusSweepData || !radiusSweepData.vineyards[radiusSweepIdx]) return;
    const v = radiusSweepData.vineyards[radiusSweepIdx];
    renderSweepVineyardPlot(v, v.infinityY, "R = " + v.radius.toFixed(2), "#c084fc");
}

/** @brief Draws the H0 and H1 diagram of the current step of the radius sweep; unused, as the radius sweep shows only the vineyard. */
function updateRadiusSweepPersistenceDiagram() {
    if (!radiusSweepData || !radiusSweepData.vineyards[radiusSweepIdx]) return;
    
    const currentVineyard = radiusSweepData.vineyards[radiusSweepIdx];
    const r = currentVineyard.radius;
    const maxVal = currentVineyard.infinityY;
    
    const h0 = currentVineyard.h0;
    const h1 = currentVineyard.h1;
    
    const traceH0 = {
        x: h0.map(d => d.birth),
        y: h0.map(d => d.death),
        mode: 'markers',
        type: 'scatter',
        name: 'H₀',
        marker: { size: 6, color: '#ef4444', symbol: 'circle', opacity: 0.6 }
    };

    const traceH1 = {
        x: h1.map(d => d.birth),
        y: h1.map(d => d.death),
        mode: 'markers',
        type: 'scatter',
        name: 'H₁',
        marker: { size: 6, color: '#3b82f6', symbol: 'triangle-up', opacity: 0.6 }
    };
    
    const diagonal = {
        x: [0, maxVal],
        y: [0, maxVal],
        mode: 'lines',
        type: 'scatter',
        name: 'Diagonal',
        line: { color: '#555', dash: 'dash', width: 1 },
        showlegend: false,
        hoverinfo: 'skip'
    };
    
    const infinityLine = {
        x: [0, maxVal],
        y: [currentVineyard.infinityY, currentVineyard.infinityY],
        mode: 'lines',
        type: 'scatter',
        name: '∞',
        line: { color: '#888', dash: 'dot', width: 1 },
        showlegend: false,
        hoverinfo: 'skip'
    };
    
    const layout = {
        xaxis: { title: { text: 'Birth', font: { size: 11, color: '#aaa' } }, color: '#888', gridcolor: '#333', range: [-maxVal * 0.02, maxVal * 1.02], zeroline: true, zerolinecolor: '#666' },
        yaxis: { title: { text: 'Death', font: { size: 11, color: '#aaa' } }, color: '#888', gridcolor: '#333', range: [-maxVal * 0.02, maxVal * 1.02], zeroline: true, zerolinecolor: '#666', scaleanchor: 'x', scaleratio: 1 },
        paper_bgcolor: 'rgba(0,0,0,0)',
        plot_bgcolor: 'rgba(10,10,15,0.5)',
        margin: { l: 45, r: 10, t: 25, b: 40 },
        legend: { x: 0.75, y: 0.15, font: { color: '#ccc', size: 9 }, bgcolor: 'rgba(0,0,0,0.6)' },
        showlegend: true,
        title: { text: `All PDs R=${r.toFixed(2)}`, font: { color: '#aaa', size: 11 }, x: 0.5 }
    };
    
    Plotly.newPlot('persistencePlot', [diagonal, infinityLine, traceH0, traceH1], layout, { displayModeBar: false, responsive: true });
}

/** @brief Stops playing the radius sweep. */
function stopRadiusSweep() {
    radiusSweepPlaying = false;
    document.getElementById('playRadiusSweepBtn').innerText = '▶';
    document.getElementById('playRadiusSweepBtn').style.background = '';
}

/** @brief Plays the radius sweep, one step every 200 ms. */
function radiusSweepAnimLoop() {
    if (!radiusSweepPlaying || !radiusSweepData) return;
    
    radiusSweepIdx = (radiusSweepIdx + 1) % radiusSweepData.radii.length;
    const pct = radiusSweepIdx / (radiusSweepData.radii.length - 1);
    document.getElementById('radiusSweepSlider').value = Math.floor(pct * 1000);
    
    updateRadiusSweepDisplay();
    draw();
    
    setTimeout(radiusSweepAnimLoop, 200);
}

document.getElementById('radiusStart').addEventListener('input', e => {
    radiusStart = parseFloat(e.target.value) || 0.5;
    if (vineyardCenter) draw();
});

document.getElementById('radiusStart').addEventListener('change', e => {
    radiusStart = parseFloat(e.target.value) || 0.5;
    if (radiusStart <= 0) {
        radiusStart = 0.1;
        e.target.value = 0.1;
    }
    if (vineyardCenter) draw();
});

document.getElementById('radiusEnd').addEventListener('input', e => {
    radiusEnd = parseFloat(e.target.value) || 5;
    if (vineyardCenter) draw();
});

document.getElementById('radiusEnd').addEventListener('change', e => {
    radiusEnd = parseFloat(e.target.value) || 5;
    if (radiusEnd <= 0) {
        radiusEnd = 0.1;
        e.target.value = 0.1;
    }
    if (vineyardCenter) draw();
});

document.getElementById('radiusSteps').addEventListener('input', e => {
    radiusSteps = parseInt(e.target.value);
    document.getElementById('radiusStepsVal').innerText = radiusSteps;
});

document.getElementById('computeRadiusSweepBtn').addEventListener('click', computeRadiusSweep);

document.getElementById('playRadiusSweepBtn').addEventListener('click', () => {
    if (!radiusSweepData) return;
    
    radiusSweepPlaying = !radiusSweepPlaying;
    const btn = document.getElementById('playRadiusSweepBtn');
    
    if (radiusSweepPlaying) {
        btn.innerText = '⏸';
        btn.style.background = 'linear-gradient(135deg, #dc2626, #ef4444)';
        radiusSweepAnimLoop();
    } else {
        btn.innerText = '▶';
        btn.style.background = '';
    }
});

document.getElementById('stopRadiusSweepBtn').addEventListener('click', () => {
    stopRadiusSweep();
    radiusSweepIdx = 0;
    document.getElementById('radiusSweepSlider').value = 0;
    if (radiusSweepData) {
        updateRadiusSweepDisplay();
        draw();
    }
});

document.getElementById('radiusSweepSlider').addEventListener('input', e => {
    if (!radiusSweepData) return;
    const pct = parseFloat(e.target.value) / 1000;
    radiusSweepIdx = Math.floor(pct * (radiusSweepData.radii.length - 1));
    updateRadiusSweepDisplay();
    draw();
});


// ========== Spline Sweep ==========
// Sweeps the OBSERVATION LOOP: continuous deformation from a captured start loop spline to a captured end loop spline.
// The curve stays fixed; the loop's control points are blended per step, re-sampled into observation centers, and one vineyard is computed per step.
// (Generalises the radius sweep, which only varies the radius of a circular loop.)

/** @brief Shows whether the start and end loops of the spline sweep are captured, and whether their numbers of points match. */
function updateSplineSweepStatus() {
    const sEl = document.getElementById('splineStartStatus');
    const eEl = document.getElementById('splineEndStatus');

    if (splineStartPts) {
        sEl.innerText = `Start loop: ${splineStartPts.length} pts${splineStartOpen ? ' (open)' : ''}`;
        sEl.style.color = '#22c55e';
    } else {
        sEl.innerText = 'No start loop';
        sEl.style.color = 'var(--text-muted)';
    }

    if (splineEndPts) {
        const mismatch = splineStartPts && splineStartPts.length !== splineEndPts.length;
        eEl.innerText = mismatch
            ? `End loop: ${splineEndPts.length} pts — must match start (${splineStartPts.length})`
            : `End loop: ${splineEndPts.length} pts${splineEndOpen ? ' (open)' : ''}`;
        eEl.style.color = mismatch ? '#f59e0b' : '#22c55e';
    } else {
        eEl.innerText = 'No end loop';
        eEl.style.color = 'var(--text-muted)';
    }
}

/**
 * @brief A snapshot of the custom loop, for the spline sweep.
 * @return `{ pts, isOpen }`, its points and whether it is open; null, with a message in the status bar, if there is no custom loop.
 */
function captureLoopForSweep() {
    if (vineyardLoopType !== 'custom') {
        updateStatus('Switch Loop to "Custom Spline" first');
        return null;
    }
    if (customLoopPoints.length < 3) {
        updateStatus('Draw a loop with at least 3 points first');
        return null;
    }
    return {
        pts: customLoopPoints.map(p => new Point(p.x, p.y)),
        isOpen: !!customLoopOpen
    };
}

/** @brief The points (1 - t) a + t b, point by point. */
function lerpControlPoints(a, b, t) {
    const out = [];
    for (let i = 0; i < a.length; i++) {
        out.push(new Point(a[i].x + (b[i].x - a[i].x) * t, a[i].y + (b[i].y - a[i].y) * t));
    }
    return out;
}

/** @brief The centers of the vineyard along the loop through pts, sampled as buildObservationCenters() samples the custom loop. */
function loopCentersFromPoints(pts, isOpen) {
    const loopSamples = sampleLoopPoints(pts, isOpen, vineyardSamples * 10);
    const centers = [];
    const step = Math.max(1, Math.floor(loopSamples.length / vineyardSamples));
    for (let i = 0; i < loopSamples.length; i += step) {
        centers.push(loopSamples[i]);
    }
    return centers;
}

/** @brief Computes the spline sweep: the vineyards along the custom loop deformed from its start shape to its end shape, in splineSweepSteps steps. */
async function computeSplineSweep() {
    if (!cachedCurveData || cachedCurveData.length === 0) {
        updateStatus('Need a curve first!');
        return;
    }
    if (!splineStartPts || !splineEndPts) {
        updateStatus('Capture both a start and an end loop first!');
        return;
    }
    if (splineStartPts.length !== splineEndPts.length) {
        updateStatus(`Loop control point counts differ (${splineStartPts.length} vs ${splineEndPts.length}) — they must match.`);
        return;
    }
    if (!PERSISTENCE_API_URL) {
        updateStatus('Error: PERSISTENCE_API_URL not set!');
        return;
    }

    saveState(); // sweep overwrites customLoopPoints; Ctrl+Z restores the drawn loop

    const isOpen = splineStartOpen;
    const steps = splineSweepSteps;

    splineSweepData = { steps: [], infinityY: 0 };
    let globalInfinityY = 0;

    try {
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;

            // Deform the observation loop; the curve is unchanged.
            const pts = lerpControlPoints(splineStartPts, splineEndPts, t);
            const centers = loopCentersFromPoints(pts, isOpen);

            if (centers.length === 0) {
                updateStatus('Could not sample the interpolated loop');
                return;
            }

            const apiResult = await computeVineyardAPI(centers, cachedCurveData);
            const infinityY = apiResult.infinityY;

            const processEntries = (entries, type) => {
                return (entries || []).map(e => ({
                    birth: e.birth,
                    death: e.death,
                    centerIdx: e.centerIdx,
                    isInfinite: e.isInfinite || false,
                    type: type
                }));
            };

            const ord0 = processEntries(apiResult.ord0, 'ord');
            const rel0 = processEntries(apiResult.rel0, 'rel');
            const ext0 = processEntries(apiResult.ext0, 'ext');
            const ord1 = processEntries(apiResult.ord1, 'ord');
            const rel1 = processEntries(apiResult.rel1, 'rel');
            const ext1 = processEntries(apiResult.ext1, 'ext');

            splineSweepData.steps.push({
                t: t,
                pts: pts,
                centers: centers,
                h0: [...ord0, ...rel0, ...ext0],
                h1: [...ord1, ...rel1, ...ext1],
                ord0, rel0, ext0, ord1, rel1, ext1,
                infinityY: infinityY
            });

            if (infinityY > globalInfinityY) globalInfinityY = infinityY;

            if (s % 3 === 0) {
                updateStatus(`Spline sweep ${Math.round((s / steps) * 100)}%`);
            }
        }

        splineSweepData.infinityY = globalInfinityY;
        vineyardMaxVal = globalInfinityY;

        updateStatus(`Spline sweep done! ${splineSweepData.steps.length} vineyards`);

        splineSweepIdx = 0;
        updateSplineSweepDisplay();

        document.getElementById('vineyardPanel').classList.add('active');
        document.getElementById('showVineyardPlot').checked = true;
        document.getElementById('persistencePanel').classList.remove('active');
        document.getElementById('showPD').checked = false;

        draw();

    } catch (err) {
        console.error('API error:', err);
        updateStatus(`Error: ${err.message}`);
    }
}

/** @brief Shows the current step of the spline sweep: its loop and its vineyard. */
function updateSplineSweepDisplay() {
    if (!splineSweepData || !splineSweepData.steps[splineSweepIdx]) return;

    const step = splineSweepData.steps[splineSweepIdx];
    document.getElementById('currentSplineStep').innerText = `t: ${step.t.toFixed(2)}`;

    // Show the deformed observation loop on the canvas (the curve is untouched).
    customLoopPoints = step.pts.map(p => new Point(p.x, p.y));
    customLoopOpen = splineStartOpen;
    const openCb = document.getElementById('customLoopOpen');
    if (openCb) openCb.checked = customLoopOpen;
    updateLoopStatus();

    vineyardCenters = step.centers;
    if (vineyardAnimIdx >= vineyardCenters.length) vineyardAnimIdx = 0;

    vineyardData = {
        h0: step.h0,
        h1: step.h1,
        ord0: step.ord0,
        rel0: step.rel0,
        ext0: step.ext0,
        ord1: step.ord1,
        rel1: step.rel1,
        ext1: step.ext1,
        infinityY: step.infinityY
    };
    vineyardMaxVal = splineSweepData.infinityY;

    // Fixed axis ranges across the whole sweep so the plot doesn't rescale each frame.
    renderSweepVineyardPlot(step, splineSweepData.infinityY, `t = ${step.t.toFixed(2)}`, '#38bdf8');
}

/** @brief Stops playing the spline sweep. */
function stopSplineSweep() {
    splineSweepPlaying = false;
    const btn = document.getElementById('playSplineSweepBtn');
    btn.innerText = '▶';
    btn.style.background = '';
}

/** @brief Plays the spline sweep, one step every 200 ms. */
function splineSweepAnimLoop() {
    if (!splineSweepPlaying || !splineSweepData) return;

    splineSweepIdx = (splineSweepIdx + 1) % splineSweepData.steps.length;
    const pct = splineSweepIdx / (splineSweepData.steps.length - 1);
    document.getElementById('splineSweepSlider').value = Math.floor(pct * 1000);

    updateSplineSweepDisplay();
    draw();

    setTimeout(splineSweepAnimLoop, 200);
}

document.getElementById('splineSweepSteps').addEventListener('input', e => {
    splineSweepSteps = parseInt(e.target.value);
    document.getElementById('splineSweepStepsVal').innerText = splineSweepSteps;
});

document.getElementById('captureSplineStartBtn').addEventListener('click', () => {
    const c = captureLoopForSweep();
    if (!c) return;
    splineStartPts = c.pts;
    splineStartOpen = c.isOpen;
    updateSplineSweepStatus();
    updateStatus(`Captured start loop (${splineStartPts.length} control points)`);
});

document.getElementById('captureSplineEndBtn').addEventListener('click', () => {
    const c = captureLoopForSweep();
    if (!c) return;
    splineEndPts = c.pts;
    splineEndOpen = c.isOpen;
    updateSplineSweepStatus();
    updateStatus(`Captured end loop (${splineEndPts.length} control points)`);
});

document.getElementById('computeSplineSweepBtn').addEventListener('click', computeSplineSweep);

document.getElementById('playSplineSweepBtn').addEventListener('click', () => {
    if (!splineSweepData) return;

    splineSweepPlaying = !splineSweepPlaying;
    const btn = document.getElementById('playSplineSweepBtn');

    if (splineSweepPlaying) {
        btn.innerText = '⏸';
        btn.style.background = 'linear-gradient(135deg, #dc2626, #ef4444)';
        splineSweepAnimLoop();
    } else {
        btn.innerText = '▶';
        btn.style.background = '';
    }
});

document.getElementById('stopSplineSweepBtn').addEventListener('click', () => {
    stopSplineSweep();
    splineSweepIdx = 0;
    document.getElementById('splineSweepSlider').value = 0;
    if (splineSweepData) {
        updateSplineSweepDisplay();
        draw();
    }
});

document.getElementById('splineSweepSlider').addEventListener('input', e => {
    if (!splineSweepData) return;
    const pct = parseFloat(e.target.value) / 1000;
    splineSweepIdx = Math.floor(pct * (splineSweepData.steps.length - 1));
    updateSplineSweepDisplay();
    draw();
});
