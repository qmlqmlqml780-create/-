export class PaperCanvas {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        this.width = 600;
        this.height = 600;
        this.centerX = this.width / 2;
        this.centerY = this.height / 2;

        this.isUnfolded = false;
        this.lastX = null;
        this.lastY = null;
        this.isCutting = false;
        this.brushSize = 20;
        this.foldCount = 8;
        this.unfoldShape = 'circle'; // Default, customizable via UI

        this.history = [];
        this.currentHistoryIndex = -1;

        this.wedgeCanvas = document.createElement('canvas');
        this.wedgeCtx = this.wedgeCanvas.getContext('2d');

        this.init();
    }

    init() {
        this.resize();
        this.reset();

        this.canvas.addEventListener('mousedown', (e) => {
            this.startCut(e.offsetX, e.offsetY);
            this.cut(e.offsetX, e.offsetY);
        });
        this.canvas.addEventListener('mousemove', (e) => {
            if (this.isCutting) {
                this.cut(e.offsetX, e.offsetY);
            }
        });
        this.canvas.addEventListener('mouseup', () => this.endCut());
        this.canvas.addEventListener('mouseleave', () => this.endCut());
    }

    resize() {
        const rect = this.canvas.getBoundingClientRect();
        this.width = rect.width;
        this.height = rect.height;
        this.centerX = this.width / 2;
        this.centerY = this.height / 2;

        this.canvas.width = this.width;
        this.canvas.height = this.height;

        this.wedgeCanvas.width = this.width;
        this.wedgeCanvas.height = this.height;
    }

    reset() {
        this.wedgeCtx.clearRect(0, 0, this.width, this.height);

        const sectorAngle = (Math.PI * 2) / this.foldCount;

        this.wedgeCtx.save();
        this.wedgeCtx.beginPath();
        this.wedgeCtx.moveTo(this.centerX, this.centerY);

        // Fill a large sector - clipping handles the shape
        this.wedgeCtx.arc(this.centerX, this.centerY, Math.max(this.width, this.height), 0, sectorAngle);

        this.wedgeCtx.closePath();
        this.wedgeCtx.fillStyle = '#d32f2f';
        this.wedgeCtx.fill();
        this.wedgeCtx.restore();

        this.lastX = null;
        this.lastY = null;
        this.isUnfolded = false;

        this.draw();
    }

    startCut(x, y) {
        this.isCutting = true;
        this.lastX = x;
        this.lastY = y;
    }

    endCut() {
        this.isCutting = false;
        this.lastX = null;
        this.lastY = null;
    }

    cut(x, y) {
        if (!this.isCutting || this.lastX === null || this.lastY === null) return;

        this.wedgeCtx.globalCompositeOperation = 'destination-out';
        this.wedgeCtx.lineWidth = this.brushSize;
        this.wedgeCtx.lineCap = 'round';
        this.wedgeCtx.lineJoin = 'round';

        this.wedgeCtx.beginPath();
        this.wedgeCtx.moveTo(this.lastX, this.lastY);
        this.wedgeCtx.lineTo(x, y);
        this.wedgeCtx.stroke();

        this.wedgeCtx.globalCompositeOperation = 'source-over';

        this.lastX = x;
        this.lastY = y;

        this.draw();
    }

    toggleFold() {
        this.isUnfolded = !this.isUnfolded;
        this.draw();
    }

    setFoldCount(count) {
        this.foldCount = count;
        this.reset();
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        const sectors = this.foldCount;
        const sectorAngle = (Math.PI * 2) / sectors;

        // Helper to define clip path based on shape preference
        // This ensures the wedge is always clipped to the correct geometric shape
        // corresponding to "Section of a Square" or "Section of a Circle"
        const drawWedgeClip = () => {
            this.ctx.beginPath();
            this.ctx.moveTo(0, 0);

            if (this.unfoldShape === 'square') {
                // Square: Intersection of Sector and Square Quadrant
                // 1. Define Sector (infinite radius to ensure coverage)
                this.ctx.arc(0, 0, Math.max(this.width, this.height), 0, sectorAngle);
                this.ctx.lineTo(0, 0);
                this.ctx.clip(); // Clip to sector

                // 2. Define Square Boundary (Positive Quadrant)
                // This automatically clips triangles for 8-fold/16-fold, and quads for 6-fold
                this.ctx.beginPath();
                this.ctx.rect(0, 0, this.width / 2, this.height / 2);
                this.ctx.clip(); // Intersect with square
            } else {
                // Circle: Simple Sector logic with radius
                this.ctx.arc(0, 0, Math.min(this.width, this.height) / 2 * 0.95, 0, sectorAngle);
                this.ctx.lineTo(0, 0);
                this.ctx.clip();
            }
        };

        if (this.isUnfolded) {
            // UNFOLDED
            for (let i = 0; i < sectors; i++) {
                this.ctx.save();
                this.ctx.translate(this.centerX, this.centerY);

                if (i % 2 === 0) {
                    this.ctx.rotate(i * sectorAngle);
                } else {
                    // Mirror symmetry for odd sectors
                    this.ctx.rotate((i + 1) * sectorAngle);
                    this.ctx.scale(1, -1);
                }

                drawWedgeClip();
                this.ctx.drawImage(this.wedgeCanvas, -this.centerX, -this.centerY);
                this.ctx.restore();
            }

        } else {
            // FOLDED: Show only one wedge
            this.ctx.save();
            this.ctx.translate(this.centerX, this.centerY);

            drawWedgeClip();
            this.ctx.drawImage(this.wedgeCanvas, -this.centerX, -this.centerY);

            // Draw Visual Outline
            // We stroke the basic sector, and the clip regions above will ensure
            // only the valid part of the stroke is visible.
            this.ctx.lineWidth = 3;
            this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.8)';

            this.ctx.beginPath();
            this.ctx.moveTo(0, 0);
            // Draw a large arc - the clip will cut it to the correct Square/Circle shape
            this.ctx.arc(0, 0, Math.max(this.width, this.height), 0, sectorAngle);
            this.ctx.closePath();
            this.ctx.stroke();

            this.ctx.restore();

            this.ctx.fillStyle = 'rgba(255, 215, 0, 0.6)';
            this.ctx.font = '14px "Noto Serif SC", serif';
            this.ctx.fillText(`已折叠 ${this.foldCount} 层`, this.centerX + 10, this.centerY + 20);
        }
    }

    saveState() {
        const imageData = this.wedgeCtx.getImageData(0, 0, this.width, this.height);
        const timestamp = Date.now();

        const state = {
            id: timestamp,
            imageData: imageData,
            foldCount: this.foldCount,
            brushSize: this.brushSize,
            timestamp: timestamp
        };

        this.history.push(state);
        this.currentHistoryIndex = this.history.length - 1;

        return state;
    }

    loadState(index) {
        if (index < 0 || index >= this.history.length) return;

        const state = this.history[index];

        this.wedgeCtx.clearRect(0, 0, this.width, this.height);
        this.wedgeCtx.putImageData(state.imageData, 0, 0);

        this.foldCount = state.foldCount;
        this.brushSize = state.brushSize;
        this.currentHistoryIndex = index;

        this.draw();
    }

    deleteState(index) {
        if (index < 0 || index >= this.history.length) return;

        this.history.splice(index, 1);

        if (this.currentHistoryIndex >= this.history.length) {
            this.currentHistoryIndex = this.history.length - 1;
        }
    }

    getHistory() {
        return this.history;
    }

    getThumbnail(state) {
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 80;
        thumbCanvas.height = 80;
        const thumbCtx = thumbCanvas.getContext('2d');

        const tempWedge = document.createElement('canvas');
        tempWedge.width = state.imageData.width;
        tempWedge.height = state.imageData.height;
        const tempWedgeCtx = tempWedge.getContext('2d');
        tempWedgeCtx.putImageData(state.imageData, 0, 0);

        const sectors = state.foldCount;
        const sectorAngle = (Math.PI * 2) / sectors;
        const scale = 80 / state.imageData.width;

        for (let i = 0; i < sectors; i++) {
            thumbCtx.save();
            thumbCtx.translate(40, 40);

            if (i % 2 === 0) {
                thumbCtx.rotate(i * sectorAngle);
            } else {
                thumbCtx.rotate((i + 1) * sectorAngle);
                thumbCtx.scale(1, -1);
            }

            thumbCtx.scale(scale, scale);
            thumbCtx.translate(-state.imageData.width / 2, -state.imageData.height / 2);

            // Re-implement basic clipping for thumbnail
            // (Simplified Circular clip for thumbnail is usually fine, but strictness is better)
            thumbCtx.beginPath();
            thumbCtx.moveTo(state.imageData.width / 2, state.imageData.height / 2);
            thumbCtx.arc(state.imageData.width / 2, state.imageData.height / 2, state.imageData.width, 0, sectorAngle);
            thumbCtx.closePath();
            thumbCtx.clip();

            thumbCtx.drawImage(tempWedge, 0, 0);
            thumbCtx.restore();
        }

        return thumbCanvas;
    }
}
