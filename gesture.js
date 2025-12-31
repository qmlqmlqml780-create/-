import { FilesetResolver, HandLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/+esm';

export class GestureManager {
    constructor(videoElement, paperInstance, feedbackElement) {
        this.video = videoElement;
        this.paper = paperInstance;
        this.feedback = feedbackElement;
        this.landmarker = null;
        this.running = false;

        // Cursor smoothing
        this.cursorX = 0;
        this.cursorY = 0;
        this.targetX = 0;
        this.targetY = 0;
        this.smoothFactor = 0.2; // 0.1=slow/smooth, 0.5=fast/jittery
    }

    async start() {
        if (this.running) return; // Already running

        this.feedback.textContent = "正在加载 AI 模型...";

        try {
            // Initialize MediaPipe if not already done
            if (!this.landmarker) {
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
                );

                this.landmarker = await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 1
                });
            }

            // Security check: Camera access requires Secure Context (HTTPS or localhost)
            // It strictly blocks file:// protocol
            if (!window.isSecureContext) {
                // Determine if it's specifically because of file://
                if (window.location.protocol === 'file:') {
                    throw new Error("LocalServerRequired");
                }
            }

            this.feedback.textContent = "请授予摄像头权限...";
            await this.setupCamera();

            this.feedback.textContent = "准备就绪！请伸出手";
            this.running = true;
            this.loop();
        } catch (error) {
            this.feedback.textContent = "❌ 手势启动失败，请使用鼠标模式";
            this.feedback.style.background = "rgba(244, 67, 54, 0.8)";
            console.error("Gesture initialization failed:", error);

            if (error.message === "LocalServerRequired") {
                this.feedback.textContent = "❌ 错误：请使用本地服务器打开";
                this.feedback.style.background = "rgba(244, 67, 54, 0.9)";
                alert("请使用 'npm run dev' 启动服务！不要直接打开 HTML 文件。");
            } else if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
                this.feedback.textContent = "❌ 摄像头权限被拒绝";
                this.feedback.style.background = "rgba(244, 67, 54, 0.9)";
                alert("您拒绝了摄像头权限。\n请点击浏览器地址栏左侧的图标，重置权限并允许使用摄像头。");
            } else {
                console.error("Gesture initialization failed:", error);
                this.feedback.textContent = `❌ 出错: ${error.message || "未知错误"}`;
                this.feedback.style.background = "rgba(244, 67, 54, 0.9)";
                alert("启动失败，详细错误：\n" + error.message);
            }
        }
    }

    stop() {
        this.running = false;

        // Stop camera stream
        if (this.video.srcObject) {
            this.video.srcObject.getTracks().forEach(track => track.stop());
            this.video.srcObject = null;
        }

        // Clear output canvas
        const ctx = document.getElementById('output_canvas').getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        }
    }

    async setupCamera() {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 }
        });
        this.video.srcObject = stream;
        return new Promise((resolve) => {
            this.video.onloadedmetadata = () => {
                this.video.play();
                resolve();
            }
        });
    }

    loop() {
        if (!this.running) return;

        const nowInMs = Date.now();
        const results = this.landmarker.detectForVideo(this.video, nowInMs);

        if (results.landmarks && results.landmarks.length > 0) {
            const hand = results.landmarks[0];

            // 8: Index Tip, 4: Thumb Tip
            const indexTip = hand[8];
            const thumbTip = hand[4];

            // Map coordinates (0-1) to Canvas size
            // Note: Video might be mirrored or different aspect ratio.
            // We assume simple mapping for now.
            // MediaPipe 0,0 is Top-Left.

            const x = indexTip.x * this.paper.width;
            const y = indexTip.y * this.paper.height;

            // Smoothing
            this.targetX = x;
            this.targetY = y;
            this.cursorX += (this.targetX - this.cursorX) * this.smoothFactor;
            this.cursorY += (this.targetY - this.cursorY) * this.smoothFactor;

            // Detect Pinch (Distance between Index and Thumb)
            const dx = (indexTip.x - thumbTip.x);
            const dy = (indexTip.y - thumbTip.y);
            // Euclidean distance in normalized coords
            const distance = Math.sqrt(dx * dx + dy * dy);

            // Threshold for pinch (tune this)
            const PINCH_THRESHOLD = 0.05;

            const isPinching = distance < PINCH_THRESHOLD;

            if (isPinching) {
                if (!this.paper.isCutting) {
                    this.paper.startCut(this.cursorX, this.cursorY);
                }
                this.paper.cut(this.cursorX, this.cursorY);
                this.feedback.textContent = "✂️ 剪裁中 (Cutting)";
                this.feedback.style.background = "rgba(211, 47, 47, 0.8)";
            } else {
                if (this.paper.isCutting) {
                    this.paper.endCut();
                }
                this.feedback.textContent = "👆 移动光标 (Moving)";
                this.feedback.style.background = "rgba(0,0,0,0.6)";
            }

            // Draw visual cursor
            this.drawCursor(this.cursorX, this.cursorY, isPinching);

        } else {
            this.feedback.textContent = "🚫 未检测到手 (No Hand)";
        }

        requestAnimationFrame(() => this.loop());
    }

    drawCursor(x, y, active) {
        const ctx = document.getElementById('output_canvas').getContext('2d');
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

        ctx.beginPath();
        ctx.arc(x, y, active ? 10 : 5, 0, 2 * Math.PI);
        ctx.fillStyle = active ? '#ffd700' : 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.stroke();
    }
}
