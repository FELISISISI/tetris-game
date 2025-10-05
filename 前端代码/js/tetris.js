class TetrisGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.blockSize = 30;
        this.cols = 10;
        this.rows = 20;
        this.board = this.createBoard();
        this.currentPiece = null;
        this.nextPiece = null;
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.gameRunning = false;
        this.gamePaused = false;
        this.dropInterval = 1000;
        this.lastDrop = 0;
        this.colors = {
            I: '#00ffff',
            O: '#ffff00',
            T: '#800080',
            S: '#00ff00',
            Z: '#ff0000',
            J: '#0000ff',
            L: '#ffa500'
        };

        this.pieces = {
            I: [
                [1, 1, 1, 1]
            ],
            O: [
                [1, 1],
                [1, 1]
            ],
            T: [
                [0, 1, 0],
                [1, 1, 1]
            ],
            S: [
                [0, 1, 1],
                [1, 1, 0]
            ],
            Z: [
                [1, 1, 0],
                [0, 1, 1]
            ],
            J: [
                [1, 0, 0],
                [1, 1, 1]
            ],
            L: [
                [0, 0, 1],
                [1, 1, 1]
            ]
        };

        this.init();
    }

    createBoard() {
        return Array(this.rows).fill().map(() => Array(this.cols).fill(0));
    }

    init() {
        this.setupEventListeners();
        this.generateNextPiece();
        this.spawnPiece();
        this.updateDisplay();
        this.draw();
    }

    setupEventListeners() {
        document.addEventListener('keydown', (e) => this.handleKeyPress(e));
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('pauseBtn').addEventListener('click', () => this.togglePause());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());
        document.getElementById('restartBtn').addEventListener('click', () => this.restartGame());
    }

    handleKeyPress(e) {
        if (!this.gameRunning || this.gamePaused) return;

        switch(e.key) {
            case 'ArrowLeft':
                this.movePiece(-1, 0);
                break;
            case 'ArrowRight':
                this.movePiece(1, 0);
                break;
            case 'ArrowDown':
                this.movePiece(0, 1);
                break;
            case 'ArrowUp':
                this.rotatePiece();
                break;
            case ' ':
                this.hardDrop();
                break;
            case 'p':
            case 'P':
                this.togglePause();
                break;
        }
        e.preventDefault();
    }

    generateNextPiece() {
        const pieceTypes = Object.keys(this.pieces);
        const randomType = pieceTypes[Math.floor(Math.random() * pieceTypes.length)];
        this.nextPiece = {
            type: randomType,
            shape: this.pieces[randomType],
            x: Math.floor((this.cols - this.pieces[randomType][0].length) / 2),
            y: 0
        };
        this.drawNextPiece();
    }

    spawnPiece() {
        this.currentPiece = this.nextPiece;
        this.generateNextPiece();

        if (this.collision()) {
            this.gameOver();
        }
    }

    collision() {
        const { x, y, shape } = this.currentPiece;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const newX = x + col;
                    const newY = y + row;

                    if (newX < 0 || newX >= this.cols || newY >= this.rows) {
                        return true;
                    }

                    if (newY >= 0 && this.board[newY][newX]) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    movePiece(dx, dy) {
        this.currentPiece.x += dx;
        this.currentPiece.y += dy;

        if (this.collision()) {
            this.currentPiece.x -= dx;
            this.currentPiece.y -= dy;

            if (dy > 0) {
                this.placePiece();
            }
        }

        this.draw();
    }

    rotatePiece() {
        const originalShape = this.currentPiece.shape;
        const rotated = this.rotateMatrix(this.currentPiece.shape);
        this.currentPiece.shape = rotated;

        if (this.collision()) {
            this.currentPiece.shape = originalShape;
        }

        this.draw();
    }

    rotateMatrix(matrix) {
        const rows = matrix.length;
        const cols = matrix[0].length;
        const rotated = Array(cols).fill().map(() => Array(rows).fill(0));

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                rotated[col][rows - 1 - row] = matrix[row][col];
            }
        }

        return rotated;
    }

    hardDrop() {
        while (!this.collision()) {
            this.currentPiece.y++;
        }
        this.currentPiece.y--;
        this.placePiece();
    }

    placePiece() {
        const { x, y, shape, type } = this.currentPiece;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    const boardY = y + row;
                    const boardX = x + col;
                    if (boardY >= 0) {
                        this.board[boardY][boardX] = type;
                    }
                }
            }
        }

        this.clearLines();
        this.spawnPiece();
        this.draw();
    }

    clearLines() {
        let linesCleared = 0;

        for (let row = this.rows - 1; row >= 0; row--) {
            if (this.board[row].every(cell => cell !== 0)) {
                this.board.splice(row, 1);
                this.board.unshift(Array(this.cols).fill(0));
                linesCleared++;
                row++; // 检查同一行，因为上面的行下移了
            }
        }

        if (linesCleared > 0) {
            this.lines += linesCleared;
            this.updateScore(linesCleared);
            this.updateLevel();
            this.updateDisplay();
        }
    }

    updateScore(linesCleared) {
        const linePoints = [0, 100, 300, 500, 800];
        this.score += linePoints[linesCleared];
    }

    updateLevel() {
        const newLevel = Math.floor(this.lines / 10) + 1;
        if (newLevel !== this.level) {
            this.level = newLevel;
            this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100);
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 绘制游戏板
        this.drawBoard();

        // 绘制当前方块
        if (this.currentPiece) {
            this.drawPiece(this.currentPiece);
        }

        // 绘制网格
        this.drawGrid();
    }

    drawBoard() {
        for (let row = 0; row < this.rows; row++) {
            for (let col = 0; col < this.cols; col++) {
                if (this.board[row][col]) {
                    this.drawBlock(col, row, this.colors[this.board[row][col]]);
                }
            }
        }
    }

    drawPiece(piece) {
        const { x, y, shape, type } = piece;
        const color = this.colors[type];

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (shape[row][col]) {
                    this.drawBlock(x + col, y + row, color);
                }
            }
        }
    }

    drawBlock(x, y, color) {
        const pixelX = x * this.blockSize;
        const pixelY = y * this.blockSize;

        // 绘制方块主体
        this.ctx.fillStyle = color;
        this.ctx.fillRect(pixelX, pixelY, this.blockSize, this.blockSize);

        // 绘制边框
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(pixelX, pixelY, this.blockSize, this.blockSize);

        // 绘制发光效果
        this.ctx.shadowColor = color;
        this.ctx.shadowBlur = 10;
        this.ctx.strokeRect(pixelX, pixelY, this.blockSize, this.blockSize);
        this.ctx.shadowBlur = 0;
    }

    drawGrid() {
        this.ctx.strokeStyle = 'rgba(0, 255, 65, 0.1)';
        this.ctx.lineWidth = 1;

        for (let i = 0; i <= this.cols; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(i * this.blockSize, 0);
            this.ctx.lineTo(i * this.blockSize, this.canvas.height);
            this.ctx.stroke();
        }

        for (let i = 0; i <= this.rows; i++) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, i * this.blockSize);
            this.ctx.lineTo(this.canvas.width, i * this.blockSize);
            this.ctx.stroke();
        }
    }

    drawNextPiece() {
        const nextPieceContainer = document.getElementById('next-piece');

        // 清空容器
        nextPieceContainer.innerHTML = '';

        // 创建canvas元素
        const canvas = document.createElement('canvas');
        canvas.width = 120;
        canvas.height = 120;
        nextPieceContainer.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (this.nextPiece) {
            const { shape, type } = this.nextPiece;
            const color = this.colors[type];
            const blockSize = 20;
            const offsetX = (canvas.width - shape[0].length * blockSize) / 2;
            const offsetY = (canvas.height - shape.length * blockSize) / 2;

            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (shape[row][col]) {
                        const x = offsetX + col * blockSize;
                        const y = offsetY + row * blockSize;

                        // 绘制方块主体
                        ctx.fillStyle = color;
                        ctx.fillRect(x, y, blockSize, blockSize);

                        // 绘制边框
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(x, y, blockSize, blockSize);

                        // 添加发光效果
                        ctx.shadowColor = color;
                        ctx.shadowBlur = 5;
                        ctx.strokeRect(x, y, blockSize, blockSize);
                        ctx.shadowBlur = 0;
                    }
                }
            }
        }
    }

    updateDisplay() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        document.getElementById('lines').textContent = this.lines;
    }

    startGame() {
        if (!this.gameRunning) {
            this.gameRunning = true;
            this.gamePaused = false;
            this.gameLoop();
        }
    }

    togglePause() {
        if (this.gameRunning) {
            this.gamePaused = !this.gamePaused;
            if (!this.gamePaused) {
                this.gameLoop();
            }
        }
    }

    resetGame() {
        this.gameRunning = false;
        this.gamePaused = false;
        this.board = this.createBoard();
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.dropInterval = 1000;
        this.generateNextPiece();
        this.spawnPiece();
        this.updateDisplay();
        this.draw();
    }

    restartGame() {
        document.getElementById('gameOverModal').classList.remove('active');
        this.resetGame();
        this.startGame();
    }

    gameOver() {
        this.gameRunning = false;
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('gameOverModal').classList.add('active');

        // 添加游戏结束动画效果
        this.canvas.classList.add('game-over-effect');
        setTimeout(() => {
            this.canvas.classList.remove('game-over-effect');
        }, 1500);
    }

    gameLoop() {
        if (!this.gameRunning || this.gamePaused) return;

        const now = Date.now();
        if (now - this.lastDrop > this.dropInterval) {
            this.movePiece(0, 1);
            this.lastDrop = now;
        }

        requestAnimationFrame(() => this.gameLoop());
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    window.game = new TetrisGame();
});