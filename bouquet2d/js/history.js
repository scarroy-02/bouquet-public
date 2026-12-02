/**
 * @file history.js
 * @brief Undo: the states saved before each change.
 */

/** @brief Saves the curves, the vineyard center and the custom loop, for undo (at most MAX_HISTORY states). */
function saveState() {
    const state = {
        curves: curves.map(curve => curve.map(p => new Point(p.x, p.y))),
        curveOpen: curveOpen.slice(),
        activeCurveIdx: activeCurveIdx,
        vineyardCenter: vineyardCenter ? new Point(vineyardCenter.x, vineyardCenter.y) : null,
        customLoopPoints: customLoopPoints.map(p => new Point(p.x, p.y))
    };
    historyStack.push(state);
    if (historyStack.length > MAX_HISTORY) historyStack.shift();
}

/** @brief Restores the last saved state, and recomputes. */
function performUndo() {
    if (historyStack.length === 0) return;
    const state = historyStack.pop();
    curves = state.curves;
    curveOpen = state.curveOpen ? state.curveOpen.slice() : curves.map(() => false);
    activeCurveIdx = state.activeCurveIdx;
    vineyardCenter = state.vineyardCenter;
    customLoopPoints = state.customLoopPoints || [];

    if (activeCurveIdx >= curves.length) activeCurveIdx = curves.length - 1;
    if (activeCurveIdx < 0) { activeCurveIdx = 0; curves = [[]]; curveOpen = [false]; }

    selectedInfo = null;
    customLoopHoverIdx = -1;
    customLoopDragIdx = -1;
    updateStatus();
    updateUI();
    updateLoopStatus();
    triggerComputation(true);
}

