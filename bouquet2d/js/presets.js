/**
 * @file presets.js
 * @brief The presets: figures (.sspl) in assets/.
 */

/** @brief The file of each preset. */
const PRESET_FILES = {
    ellipse: 'assets/ellipse.sspl',
    verticalEllipse: 'assets/vertical_ellipse.sspl',
    astroid: 'assets/astroid.sspl',
    bean: 'assets/kidney_bean.sspl',
    cardioid: 'assets/cardoid.sspl',
    offsetSpiral: 'assets/offset_spiral_scaled.sspl',
    bishopStaff: 'assets/bishop_staff_scaled.sspl',
    deformedEllipse: 'assets/deformed_ellipse.sspl'
};

/** @brief Loads a preset, by its name in PRESET_FILES. */
async function loadPreset(type) {
    const url = PRESET_FILES[type];
    if (!url) return;
    try {
        const res = await fetch(url);
        applyFigureData(await res.json());
    } catch (err) {
        updateStatus('Failed to load preset');
    }
    document.getElementById('presetSelect').value = "";
}

/**
 * @brief Loads a figure: its curves, which of them are open, and its view; the vineyard and the custom loop are cleared.
 * @param data The figure, in the format of a saved .sspl file ("symmetry-set-spline").
 */
function applyFigureData(data) {
    if (data.format !== 'symmetry-set-spline' || !Array.isArray(data.curves)) {
        updateStatus('Invalid figure file');
        return;
    }
    saveState();
    curves = data.curves.map(c => c.map(p => new Point(p.x, p.y)));
    if (curves.length === 0) curves = [[]];
    // Default existing presets to open=false so their geometry matches the original closed-curve renderings; user can flip via the Curves panel.
    if (Array.isArray(data.curveOpen) && data.curveOpen.length === curves.length) {
        curveOpen = data.curveOpen.map(Boolean);
    } else {
        curveOpen = curves.map(() => false);
    }
    activeCurveIdx = Math.min(data.activeCurveIdx ?? 0, curves.length - 1);
    if (data.view) {
        view.x = data.view.x;
        view.y = data.view.y;
        view.scale = data.view.scale;
    }
    fixedCurveMode = false;
    cachedCurveData = null;
    cachedSSData = null; sortedSSIndices = null;
    selectedInfo = null;
    vineyardCenter = null;
    vineyardData = null;
    vineyardCenters = [];
    customLoopPoints = [];
    updateLoopStatus();
    updateUI();
    triggerComputation(true);
    updateStatus(`Loaded ${curves.reduce((s, c) => s + c.length, 0)} points`);
}

