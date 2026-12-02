/**
 * @file init.js
 * @brief Starts the app, once the other scripts are loaded.
 */

/** @brief Sizes the canvas to its container, and redraws. */
function resize() {
    const container = document.querySelector('.canvas-container');
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    draw();
}
window.addEventListener('resize', resize);
resize();

updateUI();
updateStatus('Click to add points or load a preset');
