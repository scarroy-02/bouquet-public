/**
 * @file export.js
 * @brief The Export menu: saves the views as PNG images, each with its current camera or zoom.
 */

const PIXEL_RATIO = 3; // image pixels per screen pixel

/**
 * @brief Sets up the Export menu.
 * @param items The views, as `{ id, name, file, image, unavailable }`: `id` of the menu item, `file` name, `image(ratio)` a PNG data URL of the view or a promise of one, and `unavailable()` why it cannot be saved now, or ''.
 * @param onStatus Called with (text, kind) to show a message in the status bar.
 */
export function initExport(items, onStatus) {
    const button = document.getElementById('exportBtn');
    const menu = document.getElementById('exportMenu');
    const close = () => menu.classList.remove('active');

    button.addEventListener('click', () => {
        const r = button.getBoundingClientRect();
        menu.style.top = `${r.bottom + 4}px`;
        menu.style.left = `${r.left}px`;
        menu.classList.toggle('active');
    });
    document.addEventListener('click', e => {
        if (!menu.contains(e.target) && !button.contains(e.target)) close();
    });

    const save = async item => download(await item.image(PIXEL_RATIO), item.file);

    for (const item of items) {
        document.getElementById(item.id).addEventListener('click', async () => {
            close();
            const why = item.unavailable();
            if (why) return onStatus(why, 'error');
            try {
                await save(item);
                onStatus(`Saved ${item.file}`);
            } catch (err) {
                onStatus(`Could not export the ${item.name}: ${err.message}`, 'error');
            }
        });
    }

    // Everything that is on screen, one file after the other (browsers can drop downloads started at the same time)
    document.getElementById('exportAll').addEventListener('click', async () => {
        close();
        const saved = [], failed = [];
        const skipped = items.filter(item => item.unavailable()).map(item => item.name);
        for (const item of items.filter(item => !item.unavailable())) {
            try {
                await save(item);
                saved.push(item.file);
            } catch {
                failed.push(item.name);
            }
            await new Promise(resolve => setTimeout(resolve, 300));
        }
        const parts = [saved.length ? `Saved ${saved.join(', ')}.` : 'Nothing saved.'];
        if (skipped.length) parts.push(`Not on screen, so not saved: ${skipped.join(', ')}.`);
        if (failed.length) parts.push(`Could not export: ${failed.join(', ')}.`);
        onStatus(parts.join(' '), failed.length ? 'error' : '');
    });
}

/**
 * @brief A Plotly plot as on screen, on white, with its current camera (3D) or zoom (2D).
 *        The live camera of a 3D plot is read from its scene, as the layout's can be stale.
 * @param div The plot's element.
 * @param ratio Image pixels per screen pixel.
 * @return A promise of the PNG data URL.
 */
export function plotImage(div, ratio) {
    const layout = { ...structuredClone(div.layout), paper_bgcolor: '#ffffff' };
    const scene = div._fullLayout?.scene?._scene;
    if (scene?.getCamera) layout.scene = { ...layout.scene, camera: scene.getCamera() };
    return Plotly.toImage({ data: structuredClone(div.data), layout },
        { format: 'png', width: div.clientWidth, height: div.clientHeight, scale: ratio });
}

/** @brief Saves a data URL as a file, through a temporary link. */
function download(url, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
}
