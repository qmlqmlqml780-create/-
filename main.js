import { PaperCanvas } from './paper.js';
import { GestureManager } from './gesture.js';

// Setup
const videoElement = document.getElementById('webcam');
const paperCanvasElement = document.getElementById('paper_canvas');
const feedbackElement = document.getElementById('gesture-feedback');

const paper = new PaperCanvas(paperCanvasElement);
const gesture = new GestureManager(videoElement, paper, feedbackElement);

// State: Start with mouse mode (gesture disabled by default)
let gestureEnabled = false;
feedbackElement.textContent = "🖱️ 鼠标模式 - 拖动鼠标剪裁";
feedbackElement.style.background = "rgba(76, 175, 80, 0.8)"; // Green for mouse mode

// Brush size control
const brushSizeSlider = document.getElementById('brush-size');
const brushValueDisplay = document.getElementById('brush-value');

brushSizeSlider.addEventListener('input', (e) => {
    const size = parseInt(e.target.value);
    paper.brushSize = size;
    brushValueDisplay.textContent = size;
});

// Fold count control
const foldCountSelect = document.getElementById('fold-count');

foldCountSelect.addEventListener('change', (e) => {
    const count = parseInt(e.target.value);
    paper.setFoldCount(count);
});

// Unfold shape control
const unfoldShapeSelect = document.getElementById('unfold-shape');

unfoldShapeSelect.addEventListener('change', (e) => {
    paper.unfoldShape = e.target.value;
    if (paper.isUnfolded) {
        paper.draw(); // Redraw if already unfolded
    }
});

// Controls
document.getElementById('btn-reset').addEventListener('click', () => {
    paper.reset();
    updateHistoryGallery(); // Update gallery to deselect any active state
});

document.getElementById('btn-unfold').addEventListener('click', () => {
    paper.toggleFold();
    const btn = document.getElementById('btn-unfold');
    btn.textContent = paper.isUnfolded ? '折叠继续剪 (Fold)' : '展开作品 (Unfold)';
});

document.getElementById('btn-save').addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = `jianzhi-${Date.now()}.png`;
    link.href = paperCanvasElement.toDataURL();
    link.click();
});

document.getElementById('btn-toggle-mode').addEventListener('click', () => {
    gestureEnabled = !gestureEnabled;
    const btn = document.getElementById('btn-toggle-mode');

    if (gestureEnabled) {
        btn.textContent = '👋 手势模式';
        feedbackElement.textContent = "正在启动手势识别...";
        feedbackElement.style.background = "rgba(33, 150, 243, 0.8)"; // Blue
        gesture.start();
    } else {
        btn.textContent = '🖱️ 鼠标模式';
        feedbackElement.textContent = "🖱️ 鼠标模式 - 拖动鼠标剪裁";
        feedbackElement.style.background = "rgba(76, 175, 80, 0.8)"; // Green
        gesture.stop();
    }
});

// History management
const historyGallery = document.getElementById('history-gallery');
const btnSaveState = document.getElementById('btn-save-state');

function updateHistoryGallery() {
    historyGallery.innerHTML = '';

    const history = paper.getHistory();

    if (history.length === 0) {
        historyGallery.innerHTML = '<p style="color: #999; font-size: 0.8rem;">暂无保存的状态</p>';
        return;
    }

    history.forEach((state, index) => {
        const item = document.createElement('div');
        item.className = 'history-item';
        if (index === paper.currentHistoryIndex) {
            item.classList.add('active');
        }

        // Add thumbnail
        const thumbnail = paper.getThumbnail(state);
        item.appendChild(thumbnail);

        // Add delete button
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.textContent = '×';
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            paper.deleteState(index);
            updateHistoryGallery();
        };
        item.appendChild(deleteBtn);

        // Load state on click
        item.onclick = () => {
            paper.loadState(index);
            updateHistoryGallery();

            // Update fold count selector
            document.getElementById('fold-count').value = state.foldCount;

            // Update brush size
            document.getElementById('brush-size').value = state.brushSize;
            document.getElementById('brush-value').textContent = state.brushSize;
        };

        historyGallery.appendChild(item);
    });
}

btnSaveState.addEventListener('click', () => {
    paper.saveState();
    updateHistoryGallery();
});

// Don't start gesture by default
// User can enable it with the toggle button
