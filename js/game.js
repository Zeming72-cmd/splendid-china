/**
 * Game Logic for Splendid China v2.0
 * Optimized for performance with RDP simplification and cached canvas layers.
 */

const App = {
    data: null,
    pieces: [],
    
    // Canvas Layers
    staticCanvas: null,  // Background, Targets, Locked Pieces
    dynamicCanvas: null, // Floating Pieces, Dragged Piece
    staticCtx: null,
    dynamicCtx: null,
    
    // State
    mode: 'practice', 
    score: 0,
    timeLeft: 0,
    timerInterval: null,
    gameState: 'idle', 
    
    // Interaction
    dragPiece: null,
    dragOffset: {x:0, y:0},
    
    // Viewport / Transform
    // Geo Scale (fixed for initial fit)
    geoScale: 1,
    geoOffset: {x:0, y:0},
    
    // View Scale (Zoom/Pan)
    view: {
        scale: 1,
        x: 0,
        y: 0
    },
    isPanning: false,
    lastMouse: {x:0, y:0},
    
    bounds: null,
    
    colors: [
        '#FFB7DD', '#FFCCCC', '#FFC8B4', '#FFDDAA', '#FFEE99', '#FFFFBB', '#EEFFBB', '#CCFF99', '#99FF99', '#99FFCC', '#CCFFFF', '#99CCFF', '#9999FF', '#CC99FF', '#FF99CC' 
    ],
    
    // Constants
    CHALLENGE_TIME: 180,
    SNAP_DIST: 20, 
    SIMPLIFY_TOLERANCE: 0.01, 
    MIN_ZOOM: 0.5,
    MAX_ZOOM: 5,

    // Sound Manager
    audio: {
        ctx: null,
        muted: false,
        init() {
            try {
                window.AudioContext = window.AudioContext || window.webkitAudioContext;
                this.ctx = new AudioContext();
            } catch(e) { console.warn('Audio API not supported'); }
        },
        play(type) {
            if(this.muted || !this.ctx) return;
            if(this.ctx.state === 'suspended') this.ctx.resume();
            
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            const now = this.ctx.currentTime;
            
            if(type === 'snap') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(600, now);
                osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
            } else if(type === 'drag') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(150, now);
                gain.gain.setValueAtTime(0.1, now);
                gain.gain.linearRampToValueAtTime(0.01, now + 0.1);
                osc.start(now);
                osc.stop(now + 0.1);
            } else if(type === 'tick') {
                osc.type = 'square';
                osc.frequency.setValueAtTime(800, now);
                gain.gain.setValueAtTime(0.05, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
                osc.start(now);
                osc.stop(now + 0.05);
            } else if(type === 'win') {
                // Simple arpeggio
                [440, 554, 659, 880].forEach((freq, i) => {
                    const o = this.ctx.createOscillator();
                    const g = this.ctx.createGain();
                    o.connect(g);
                    g.connect(this.ctx.destination);
                    o.frequency.value = freq;
                    g.gain.setValueAtTime(0.2, now + i*0.1);
                    g.gain.exponentialRampToValueAtTime(0.01, now + i*0.1 + 0.4);
                    o.start(now + i*0.1);
                    o.stop(now + i*0.1 + 0.4);
                });
            }
        }
    },

    // Capital Cities Data (Names)
    capitals: {
        '北京市': '北京', '天津市': '天津', '河北省': '石家庄', '山西省': '太原',
        '内蒙古自治区': '呼和浩特', '辽宁省': '沈阳', '吉林省': '长春', '黑龙江省': '哈尔滨',
        '上海市': '上海', '江苏省': '南京', '浙江省': '杭州', '安徽省': '合肥',
        '福建省': '福州', '江西省': '南昌', '山东省': '济南', '河南省': '郑州',
        '湖北省': '武汉', '湖南省': '长沙', '广东省': '广州', '广西壮族自治区': '南宁',
        '海南省': '海口', '重庆市': '重庆', '四川省': '成都', '贵州省': '贵阳',
        '云南省': '昆明', '西藏自治区': '拉萨', '陕西省': '西安', '甘肃省': '兰州',
        '青海省': '西宁', '宁夏回族自治区': '银川', '新疆维吾尔自治区': '乌鲁木齐',
        '台湾省': '台北', '香港特别行政区': '香港', '澳门特别行政区': '澳门'
    },
    
    // Capital Coordinates (Geo Lon/Lat) - Corrected locations
    capitalLocations: {
        '北京市': {x: 116.4074, y: 39.9042},
        '天津市': {x: 117.2009, y: 39.0842},
        '河北省': {x: 114.5149, y: 38.0428}, // 石家庄
        '山西省': {x: 112.5489, y: 37.8706}, // 太原
        '内蒙古自治区': {x: 111.7656, y: 40.8175}, // 呼和浩特
        '辽宁省': {x: 123.4315, y: 41.8057}, // 沈阳
        '吉林省': {x: 125.3235, y: 43.8171}, // 长春
        '黑龙江省': {x: 126.6617, y: 45.7423}, // 哈尔滨
        '上海市': {x: 121.4737, y: 31.2304},
        '江苏省': {x: 118.7969, y: 32.0603}, // 南京
        '浙江省': {x: 120.1551, y: 30.2741}, // 杭州
        '安徽省': {x: 117.2272, y: 31.8206}, // 合肥
        '福建省': {x: 119.2965, y: 26.0745}, // 福州
        '江西省': {x: 115.8579, y: 28.6820}, // 南昌
        '山东省': {x: 117.1205, y: 36.6510}, // 济南
        '河南省': {x: 113.6253, y: 34.7466}, // 郑州
        '湖北省': {x: 114.3054, y: 30.5931}, // 武汉
        '湖南省': {x: 112.9388, y: 28.2282}, // 长沙
        '广东省': {x: 113.2644, y: 23.1291}, // 广州
        '广西壮族自治区': {x: 108.3661, y: 22.8172}, // 南宁
        '海南省': {x: 110.1983, y: 20.0440}, // 海口
        '重庆市': {x: 106.5516, y: 29.5630},
        '四川省': {x: 104.0665, y: 30.5723}, // 成都
        '贵州省': {x: 106.6302, y: 26.6477}, // 贵阳
        '云南省': {x: 102.7100, y: 25.0458}, // 昆明
        '西藏自治区': {x: 91.1409, y: 29.6456}, // 拉萨
        '陕西省': {x: 108.9398, y: 34.3416}, // 西安
        '甘肃省': {x: 103.8343, y: 36.0611}, // 兰州
        '青海省': {x: 101.7782, y: 36.6232}, // 西宁
        '宁夏回族自治区': {x: 106.2309, y: 38.4872}, // 银川
        '新疆维吾尔自治区': {x: 87.6168, y: 43.8256}, // 乌鲁木齐
        '台湾省': {x: 121.5091, y: 25.0443}, // 台北
        '香港特别行政区': {x: 114.1694, y: 22.3193},
        '澳门特别行政区': {x: 113.5439, y: 22.1987}
    },
    
    // Manual Label Offsets (for visual correction if needed)
    labelOffsets: {
        // '河北省': {x: 0, y: 80}, // Removed: Now using accurate Shijiazhuang coords
    },

    init() {
        this.audio.init();
        this.staticCanvas = document.getElementById('static-canvas');
        this.dynamicCanvas = document.getElementById('dynamic-canvas');
        this.staticCtx = this.staticCanvas.getContext('2d');
        this.dynamicCtx = this.dynamicCanvas.getContext('2d');
        
        this.resize();
        window.addEventListener('resize', () => this.resize());
        
        if(window.CHINA_GEOJSON && window.CHINA_GEOJSON.features.length > 0) {
            // Delay processing slightly to allow UI to render
            requestAnimationFrame(() => {
                this.processData(window.CHINA_GEOJSON);
                this.startPractice();
            });
        } else {
            this.showModal(true, '需先构建数据', '检测到数据文件为空。请先运行 builder.html 获取地图数据。', '我知道了');
        }
        
        this.setupEvents();
        this.loop();
    },
    
    resize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.staticCanvas.width = w;
        this.staticCanvas.height = h;
        this.dynamicCanvas.width = w;
        this.dynamicCanvas.height = h;
        
        if(this.data) {
            this.calcTransform();
            this.arrangeTray(); // Re-arrange tray on resize
            this.redrawStatic();
            // Dynamic layer redraws in loop
        }
    },
    
    // --- Data Processing & Optimization ---
    
    mercator(lon, lat) {
        const x = lon;
        const latRad = Math.min(89.5, Math.max(-89.5, lat)) * Math.PI / 180;
        const y = Math.log(Math.tan(Math.PI / 4 + latRad / 2)) * 180 / Math.PI;
        return { x, y };
    },

    processData(geojson) {
        this.data = geojson;
        let features = geojson.features;
        
        // --- Merge HK/Macau into Guangdong ---
        const gdIndex = features.findIndex(f => f.properties.name.includes('广东'));
        const hkIndex = features.findIndex(f => f.properties.name.includes('香港'));
        const moIndex = features.findIndex(f => f.properties.name.includes('澳门'));
        
        if (gdIndex !== -1 && hkIndex !== -1 && moIndex !== -1) {
            const gd = features[gdIndex];
            const hk = features[hkIndex];
            const mo = features[moIndex];
            
            // Helper to get centroid of a feature
            const getCentroid = (f) => {
                // Simple bounding box center
                let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
                const processRing = (ring) => {
                    ring.forEach(p => {
                        if(p[0]<minX) minX=p[0]; if(p[0]>maxX) maxX=p[0];
                        if(p[1]<minY) minY=p[1]; if(p[1]>maxY) maxY=p[1];
                    });
                };
                const g = f.geometry;
                if(g.type === 'Polygon') processRing(g.coordinates[0]);
                else if(g.type === 'MultiPolygon') g.coordinates.forEach(poly => processRing(poly[0]));
                return {x: (minX+maxX)/2, y: (minY+maxY)/2};
            };

            const hkCenter = getCentroid(hk);
            const moCenter = getCentroid(mo);

            // Store sub-labels
            gd.properties.subLabels = [
                { text: '香港', x: hkCenter.x, y: hkCenter.y },
                { text: '澳门', x: moCenter.x, y: moCenter.y }
            ];
            
            // Ensure Guangdong is MultiPolygon
            let gdPolys = [];
            if (gd.geometry.type === 'Polygon') {
                gdPolys.push(gd.geometry.coordinates);
            } else if (gd.geometry.type === 'MultiPolygon') {
                gdPolys = gd.geometry.coordinates;
            }
            
            // Add HK
            if (hk.geometry.type === 'Polygon') {
                gdPolys.push(hk.geometry.coordinates);
            } else if (hk.geometry.type === 'MultiPolygon') {
                hk.geometry.coordinates.forEach(p => gdPolys.push(p));
            }
            
            // Add Macau
            if (mo.geometry.type === 'Polygon') {
                gdPolys.push(mo.geometry.coordinates);
            } else if (mo.geometry.type === 'MultiPolygon') {
                mo.geometry.coordinates.forEach(p => gdPolys.push(p));
            }
            
            // Update Guangdong
            gd.geometry.type = 'MultiPolygon';
            gd.geometry.coordinates = gdPolys;
            gd.properties.name = '广东省'; 
            gd.properties.isMerged = true; 
            
            // Remove HK and Macau
            features = features.filter((f, i) => i !== hkIndex && i !== moIndex);
        }
        
        // 1. Calculate Bounds (in Mercator)
        let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
        
        features.forEach(f => {
            const processRing = (ring) => {
                ring.forEach(p => {
                    const mp = this.mercator(p[0], p[1]);
                    if(mp.x<minX) minX=mp.x; if(mp.x>maxX) maxX=mp.x;
                    if(mp.y<minY) minY=mp.y; if(mp.y>maxY) maxY=mp.y;
                });
            };
            const g = f.geometry;
            if(g.type === 'Polygon') processRing(g.coordinates[0]);
            else if(g.type === 'MultiPolygon') g.coordinates.forEach(poly => processRing(poly[0]));
        });
        this.bounds = { minX, minY, maxX, maxY, width: maxX-minX, height: maxY-minY };
        
        // 2. Create Pieces with Simplification
        this.pieces = features.map((f, i) => {
            const name = f.properties.name;
            const geom = f.geometry;
            let rawPolys = []; // Array of rings
            
            if(geom.type === 'Polygon') rawPolys.push(geom.coordinates[0]);
            else if(geom.type === 'MultiPolygon') geom.coordinates.forEach(p => rawPolys.push(p[0]));
            
            // Simplify Geometries (Critical for Performance)
            const simplePolys = rawPolys.map(ring => this.simplifyPoly(ring, this.SIMPLIFY_TOLERANCE));
            
            // Calculate Center (Target)
            // Strategy: 
            // - Municipalities: Use defined City Center (Capital Location)
            // - Provinces: Use Geometric Centroid for the Piece Center (for balanced dragging), 
            //   but store Capital Location separately for the Star.
            let targetGeo = {x: 0, y: 0};
            const isMuni = ['北京市', '天津市', '上海市', '重庆市'].includes(name);
            
            // 1. Calculate Centroid (Default)
            let mainPoly = simplePolys[0];
            let maxLen = 0;
            simplePolys.forEach(p => { if(p.length > maxLen) { maxLen=p.length; mainPoly=p; } });
            
            let cx=0, cy=0;
            mainPoly.forEach(p => { cx+=p[0]; cy+=p[1]; });
            cx /= mainPoly.length;
            cy /= mainPoly.length;
            targetGeo = {x: cx, y: cy};

            // 2. Override for Municipalities or if specified manually
            if(isMuni && this.capitalLocations[name]) {
                targetGeo = this.capitalLocations[name];
            }

            // 3. Store Capital Location separately
            let capitalGeo = null;
            if(this.capitalLocations[name]) {
                capitalGeo = this.capitalLocations[name];
            }
            
            return {
                id: i,
                name: name,
                subLabels: f.properties.subLabels || [], // Copy sub-labels
                polys: simplePolys, // Lat/Lon coords
                targetGeo: targetGeo,
                capitalGeo: capitalGeo, // Exact location of the capital
                currentPos: {x:0, y:0}, 
                locked: false,
                color: this.colors[i % this.colors.length],
                pathCache: null 
            };
        });
        
        this.calcTransform(); // Calculate scale and generate path caches
        this.arrangeTray();
    },
    
    // Ramer-Douglas-Peucker Algorithm
    simplifyPoly(points, tolerance) {
        if (points.length <= 2) return points;
        const sqTolerance = tolerance * tolerance;
        
        let maxSqDist = 0;
        let index = 0;
        const end = points.length - 1;
        
        for (let i = 1; i < end; i++) {
            const sqDist = this.getSqSegDist(points[i], points[0], points[end]);
            if (sqDist > maxSqDist) {
                maxSqDist = sqDist;
                index = i;
            }
        }
        
        if (maxSqDist > sqTolerance) {
            const left = this.simplifyPoly(points.slice(0, index + 1), tolerance);
            const right = this.simplifyPoly(points.slice(index), tolerance);
            return left.slice(0, left.length - 1).concat(right);
        }
        return [points[0], points[end]];
    },
    
    getSqSegDist(p, p1, p2) {
        let x = p1[0], y = p1[1], dx = p2[0] - x, dy = p2[1] - y;
        if (dx !== 0 || dy !== 0) {
            const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
            if (t > 1) { x = p2[0]; y = p2[1]; }
            else if (t > 0) { x += dx * t; y += dy * t; }
        }
        dx = p[0] - x; dy = p[1] - y;
        return dx * dx + dy * dy;
    },
    
    calcTransform() {
        if(!this.bounds) return;
        
        const w = this.staticCanvas.width;
        const h = this.staticCanvas.height;
        const mapH_avail = h * 0.80; // Top 80% for map (Increased from 75%)
        
        // Map constraints: 
        const mapW_target = w * 0.95; // Wider map area
        const mapH_target = mapH_avail * 0.95;
        
        const geoW = this.bounds.width || 1;
        const geoH = this.bounds.height || 1;
        
        // Calculate scale to fit
        const scaleX = mapW_target / geoW;
        const scaleY = mapH_target / geoH;
        this.geoScale = Math.min(scaleX, scaleY);
        
        // Center the map in the top area
        const actualMapW = geoW * this.geoScale;
        const actualMapH = geoH * this.geoScale;
        
        this.geoOffset = {
            x: (w - actualMapW) / 2,
            y: (mapH_avail - actualMapH) / 2
        };
        
        // Re-generate Path2D caches when transform changes
        this.updatePathCaches();
    },
    
    project(lon, lat) {
        // Mercator Projection
        const mp = this.mercator(lon, lat);
        
        // x_screen = (x_merc - minX) * geoScale + offset_x
        // y_screen = (maxY - y_merc) * geoScale + offset_y  <-- Flip Y
        
        return {
            x: (mp.x - this.bounds.minX) * this.geoScale + this.geoOffset.x,
            y: (this.bounds.maxY - mp.y) * this.geoScale + this.geoOffset.y
        };
    },

    updatePathCaches() {
        this.pieces.forEach(p => {
            const path = new Path2D();
            const center = this.project(p.targetGeo.x, p.targetGeo.y);
            
            p.polys.forEach(ring => {
                if(ring.length < 2) return;
                
                const p0 = this.project(ring[0][0], ring[0][1]);
                path.moveTo(p0.x - center.x, p0.y - center.y);
                
                for(let i=1; i<ring.length; i++) {
                    const pt = this.project(ring[i][0], ring[i][1]);
                    path.lineTo(pt.x - center.x, pt.y - center.y);
                }
                path.closePath();
            });
            
            p.pathCache = path;
        });
    },
    
    arrangeTray() {
        // Arrange unlocked pieces in Bottom Tray (20% height)
        const w = this.staticCanvas.width;
        const h = this.staticCanvas.height;
        const trayH = h * 0.20;
        const startY = h - trayH;
        
        const piecesToArrange = this.pieces.filter(p => !p.locked);
        
        // Grid Layout
        const rows = 2; // Reduced rows for shorter tray
        const cols = Math.ceil(piecesToArrange.length / rows);
        const cellW = w / cols;
        const cellH = trayH / rows;
        
        piecesToArrange.forEach((p, i) => {
            const r = Math.floor(i / cols);
            const c = i % cols;
            
            // Add jitter
            const jX = (Math.random()-0.5) * cellW * 0.2;
            const jY = (Math.random()-0.5) * cellH * 0.2;
            
            p.currentPos = {
                x: c * cellW + cellW/2 + jX,
                y: startY + r * cellH + cellH/2 + jY
            };
        });
    },

    // --- Game Loop & Rendering ---
    
    startPractice() {
        this.mode = 'practice';
        this.resetGame();
        this.timeLeft = 0;
        document.getElementById('mode-practice').classList.add('active');
        document.getElementById('mode-challenge').classList.remove('active');
        
        this.timerInterval = setInterval(() => {
            this.timeLeft++;
            this.updateUI();
        }, 1000);
        this.updateUI();
    },
    
    startChallenge() {
        this.mode = 'challenge';
        this.resetGame();
        this.timeLeft = this.CHALLENGE_TIME;
        document.getElementById('mode-practice').classList.remove('active');
        document.getElementById('mode-challenge').classList.add('active');
        
        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            if(this.timeLeft <= 0) this.endGame(false);
            else if(this.timeLeft <= 10) this.audio.play('tick');
            this.updateUI();
        }, 1000);
        this.updateUI();
    },
    
    resetGame() {
        this.gameState = 'playing';
        this.score = 0;
        // timeLeft is set in start* methods
        if(this.timerInterval) clearInterval(this.timerInterval);
        
        this.pieces.forEach(p => {
            p.locked = false;
        });
        this.arrangeTray();
        this.showModal(false);
        this.redrawStatic();
        this.updateUI();
    },
    
    endGame(success) {
        this.gameState = 'finished';
        if(this.timerInterval) clearInterval(this.timerInterval);
        
        if(success) this.audio.play('win');
        
        let desc = `最终得分: ${this.score}`;
        if(this.mode === 'practice') {
            const m = Math.floor(this.timeLeft / 60);
            const s = this.timeLeft % 60;
            desc = `耗时: ${m}:${s.toString().padStart(2,'0')}`;
        }
        
        this.showModal(true, success ? '挑战成功！' : '时间到！', desc, '再玩一次');
    },
    
    screenToWorld(x, y) {
        return {
            x: (x - this.view.x) / this.view.scale,
            y: (y - this.view.y) / this.view.scale
        };
    },

    redrawStatic() {
        const ctx = this.staticCtx;
        const w = this.staticCanvas.width;
        const h = this.staticCanvas.height;
        const trayH = h * 0.20;
        const mapH = h - trayH;
        
        // Reset transform to clear entire canvas
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, w, h);
        
        // --- Draw Map Area & Tray Background ---
        // Map Area (Top)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, mapH);
        
        // Tray Area (Bottom) - Beautiful Gradient
        const grad = ctx.createLinearGradient(0, mapH, 0, h);
        grad.addColorStop(0, '#e2e8f0'); // Slate-200
        grad.addColorStop(1, '#cbd5e1'); // Slate-300
        ctx.fillStyle = grad;
        ctx.fillRect(0, mapH, w, trayH);
        
        // Inner Shadow for Tray (Top Edge)
        const shadowGrad = ctx.createLinearGradient(0, mapH, 0, mapH + 10);
        shadowGrad.addColorStop(0, 'rgba(0,0,0,0.1)');
        shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = shadowGrad;
        ctx.fillRect(0, mapH, w, 10);
        
        // Divider Line
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, mapH); ctx.lineTo(w, mapH);
        ctx.stroke();
        
        // Clip Map Area for subsequent drawing
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, mapH);
        ctx.clip();
        
        // Apply View Transform
        ctx.setTransform(this.view.scale, 0, 0, this.view.scale, this.view.x, this.view.y);
        
        // 1. Draw Background Slots (China Map Outline)
        ctx.save();
        this.pieces.forEach(p => {
            const center = this.project(p.targetGeo.x, p.targetGeo.y);
            ctx.translate(center.x, center.y);
            
            ctx.lineWidth = 2 / this.view.scale; // Scale stroke width
            ctx.strokeStyle = '#e5e7eb'; 
            ctx.fillStyle = '#f9fafb';   
            
            if(p.pathCache) {
                ctx.stroke(p.pathCache);
                ctx.fill(p.pathCache);
            }
            
            ctx.translate(-center.x, -center.y);
        });
        ctx.restore();
        
        // 2. Draw Locked Pieces
        this.pieces.forEach(p => {
            if(p.locked) {
                const center = this.project(p.targetGeo.x, p.targetGeo.y);
                ctx.save();
                ctx.translate(center.x, center.y);
                
                ctx.fillStyle = p.color;
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1 / this.view.scale;
                ctx.shadowColor = 'rgba(0,0,0,0.1)';
                ctx.shadowBlur = 5 / this.view.scale;
                
                if(p.pathCache) {
                    ctx.fill(p.pathCache);
                    ctx.stroke(p.pathCache);
                }
                
                // --- Labels ---
                // Base Font Size
                const fontSize = 12 / this.view.scale;
                ctx.fillStyle = '#374151';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.font = `${fontSize}px sans-serif`;
                
                // Calculate Offset
                let offX = 0, offY = 0;
                if(this.labelOffsets[p.name]) {
                    offX = this.labelOffsets[p.name].x / this.view.scale;
                    offY = this.labelOffsets[p.name].y / this.view.scale;
                }
                
                // Show Province Name
                if(this.view.scale > 0.6) {
                    ctx.fillText(p.name, offX, offY);
                }
                
                // Capital Logic
                const isMuni = ['北京市', '天津市', '上海市', '重庆市'].includes(p.name);
                
                if(this.view.scale > 1.5 && this.capitals[p.name] && !isMuni) {
                     ctx.font = `bold ${fontSize * 0.9}px sans-serif`;
                     ctx.fillStyle = '#1f2937';
                     
                     if(p.capitalGeo) {
                         const capProj = this.project(p.capitalGeo.x, p.capitalGeo.y);
                         const capX = capProj.x - center.x;
                         const capY = capProj.y - center.y;
                         
                         // Draw Star at exact location
                         ctx.fillText('★', capX, capY);
                         
                         // Draw Name to the right
                         ctx.textAlign = 'left';
                         ctx.fillText(this.capitals[p.name], capX + fontSize * 0.6, capY + fontSize * 0.1);
                         ctx.textAlign = 'center'; // Restore
                     } else {
                         // Fallback (should not happen if data is complete)
                         ctx.fillText('★' + this.capitals[p.name], offX, offY + fontSize * 1.4);
                     }
                }
                
                // Special Beijing Star
                if(p.name === '北京市') {
                     // For Beijing, targetGeo IS capitalGeo, so draw at (0,0) + offset
                     this.drawStar(ctx, offX, offY - fontSize * 0.8, 5, fontSize * 0.6, fontSize * 0.3);
                }
                
                // Show Sub-labels (HK/Macau)
                if(p.subLabels && p.subLabels.length > 0 && this.view.scale > 1.0) {
                    ctx.font = `${fontSize * 0.8}px sans-serif`;
                    ctx.fillStyle = '#374151';
                    
                    p.subLabels.forEach(sl => {
                        const slProj = this.project(sl.x, sl.y);
                        const relX = slProj.x - center.x;
                        const relY = slProj.y - center.y;
                        ctx.fillText(sl.text, relX, relY);
                    });
                }
                
                ctx.restore();
            }
        });
        
        ctx.restore(); // Restore clip
    },

    drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
        let rot = Math.PI / 2 * 3;
        let x = cx;
        let y = cy;
        let step = Math.PI / spikes;

        ctx.beginPath();
        ctx.moveTo(cx, cy - outerRadius);
        for (let i = 0; i < spikes; i++) {
            x = cx + Math.cos(rot) * outerRadius;
            y = cy + Math.sin(rot) * outerRadius;
            ctx.lineTo(x, y);
            rot += step;

            x = cx + Math.cos(rot) * innerRadius;
            y = cy + Math.sin(rot) * innerRadius;
            ctx.lineTo(x, y);
            rot += step;
        }
        ctx.lineTo(cx, cy - outerRadius);
        ctx.closePath();
        ctx.fillStyle = '#ef4444'; // Red
        ctx.fill();
        ctx.strokeStyle = '#b91c1c';
        ctx.lineWidth = outerRadius * 0.1;
        ctx.stroke();
    },
    
    loop() {
        const ctx = this.dynamicCtx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.dynamicCanvas.width, this.dynamicCanvas.height);
        
        // Draw Floating Pieces (in Screen Space, but scaled to match zoom)
        this.pieces.forEach(p => {
            if(!p.locked && p !== this.dragPiece) {
                this.drawPieceDynamic(ctx, p);
            }
        });
        
        if(this.dragPiece) {
            this.drawPieceDynamic(ctx, this.dragPiece, true);
        }
        
        requestAnimationFrame(() => this.loop());
    },
    
    drawPieceDynamic(ctx, p, isDrag=false) {
        ctx.save();
        
        // 1. Translate to Screen Position
        ctx.translate(p.currentPos.x, p.currentPos.y);
        
        // 2. Scale logic
        let scale = this.view.scale;
        
        // If unlocked and NOT dragging, piece is in tray (or dropped) -> Use fixed tray scale
        if(!isDrag && !p.locked) {
             scale = 0.6; // Fixed scale for tray items
        }
        
        ctx.scale(scale, scale);
        
        if(isDrag) {
            ctx.scale(1.1, 1.1); // Extra pop when dragging
            ctx.shadowColor = 'rgba(0,0,0,0.2)';
            ctx.shadowBlur = 20 / this.view.scale;
            ctx.shadowOffsetY = 10 / this.view.scale;
        } else {
             ctx.shadowColor = 'rgba(0,0,0,0.1)';
             ctx.shadowBlur = 2 / scale;
             ctx.shadowOffsetY = 1 / scale;
        }
        
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5 / scale;
        
        if(p.pathCache) {
            ctx.fill(p.pathCache);
            ctx.stroke(p.pathCache);
        }
        
        ctx.restore();
    },
    
    // --- Interaction ---
    
    setupEvents() {
        this.dynamicCanvas.style.pointerEvents = 'auto';
        
        this.dynamicCanvas.addEventListener('mousedown', e => this.onDown(e));
        window.addEventListener('mousemove', e => this.onMove(e)); // Window to handle drag out
        window.addEventListener('mouseup', e => this.onUp(e));
        window.addEventListener('wheel', e => this.onWheel(e), {passive: false});
        
        // UI Buttons
        document.getElementById('mode-practice').onclick = () => this.startPractice();
        document.getElementById('mode-challenge').onclick = () => this.startChallenge();
        document.getElementById('modal-btn').onclick = () => {
            if(this.mode === 'challenge') this.startChallenge();
            else this.startPractice();
        };
        document.getElementById('btn-reset').onclick = () => this.resetView();
        document.getElementById('btn-sound').onclick = () => this.toggleSound();
    },
    
    toggleSound() {
        this.audio.muted = !this.audio.muted;
        document.getElementById('icon-sound-on').style.display = this.audio.muted ? 'none' : 'block';
        document.getElementById('icon-sound-off').style.display = this.audio.muted ? 'block' : 'none';
    },
    
    resetView() {
        this.view = { scale: 1, x: 0, y: 0 };
        this.redrawStatic();
    },
    
    getMousePos(e) {
        const rect = this.dynamicCanvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    },
    
    onWheel(e) {
        e.preventDefault();
        const m = this.getMousePos(e);
        const worldPos = this.screenToWorld(m.x, m.y);
        
        const delta = Math.sign(e.deltaY);
        const zoomFactor = 1.1;
        let newScale = this.view.scale;
        
        if(delta < 0) newScale *= zoomFactor; // Zoom In
        else newScale /= zoomFactor;          // Zoom Out
        
        newScale = Math.min(Math.max(newScale, this.MIN_ZOOM), this.MAX_ZOOM);
        
        // Adjust Pan to zoom towards mouse
        // mouse = (world * scale) + pan
        // pan = mouse - (world * scale)
        this.view.x = m.x - worldPos.x * newScale;
        this.view.y = m.y - worldPos.y * newScale;
        this.view.scale = newScale;
        
        this.redrawStatic();
    },

    onDown(e) {
        if(this.gameState === 'finished') return;
        const m = this.getMousePos(e);
        
        // Hit test
        for(let i=this.pieces.length-1; i>=0; i--) {
            const p = this.pieces[i];
            if(p.locked) continue;
            
            if(Math.abs(p.currentPos.x - m.x) > 500 || Math.abs(p.currentPos.y - m.y) > 500) continue;

            this.dynamicCtx.save();
            this.dynamicCtx.setTransform(1, 0, 0, 1, 0, 0);
            this.dynamicCtx.translate(p.currentPos.x, p.currentPos.y);
            
            // Scale must match drawPieceDynamic
            // When not dragging, we are in "tray mode" -> scale 0.6
            const scale = 0.6; 
            this.dynamicCtx.scale(scale, scale);
            
            const hit = this.dynamicCtx.isPointInPath(p.pathCache, m.x, m.y);
            this.dynamicCtx.restore();
            
            if(hit) {
                this.audio.play('drag');
                this.dragPiece = p;
                this.dragOffset = { x: p.currentPos.x - m.x, y: p.currentPos.y - m.y };
                this.pieces.splice(i, 1);
                this.pieces.push(p);
                this.dynamicCanvas.style.cursor = 'grabbing';
                return;
            }
        }
        
        // If no hit, start Panning
        // Restrict panning to Map Area (Top 80%)
        const h = this.staticCanvas.height;
        const trayH = h * 0.20;
        if(m.y < h - trayH) {
            this.isPanning = true;
            this.lastMouse = m;
            this.dynamicCanvas.style.cursor = 'move';
        }
    },
    
    onMove(e) {
        const m = this.getMousePos(e);
        
        if(this.isPanning) {
            const dx = m.x - this.lastMouse.x;
            const dy = m.y - this.lastMouse.y;
            this.view.x += dx;
            this.view.y += dy;
            this.lastMouse = m;
            this.redrawStatic();
            return;
        }

        if(!this.dragPiece) return;
        
        // Drag in Screen Space
        this.dragPiece.currentPos.x = m.x + this.dragOffset.x;
        this.dragPiece.currentPos.y = m.y + this.dragOffset.y;
    },
    
    onUp(e) {
        this.isPanning = false;
        
        if(!this.dragPiece) {
            this.dynamicCanvas.style.cursor = 'default';
            return;
        }
        
        const p = this.dragPiece;
        // Target in World Space
        const targetWorld = this.project(p.targetGeo.x, p.targetGeo.y);
        // Target in Screen Space: (World * Scale) + Pan
        const targetScreen = {
            x: targetWorld.x * this.view.scale + this.view.x,
            y: targetWorld.y * this.view.scale + this.view.y
        };
        
        const dist = Math.hypot(p.currentPos.x - targetScreen.x, p.currentPos.y - targetScreen.y);
        
        // Snap Distance (Screen Pixels)
        if(dist < this.SNAP_DIST) {
            this.audio.play('snap');
            p.locked = true;
            // p.currentPos is irrelevant now as it will be drawn by redrawStatic
            this.addScore(100);
            this.showNotification(`拼入: ${p.name}`);
            this.redrawStatic(); 
            
            if(this.pieces.every(pc => pc.locked)) {
                this.endGame(true);
            }
        }
        
        this.dragPiece = null;
        this.dynamicCanvas.style.cursor = 'default';
    },
    
    addScore(pts) {
        this.score += pts;
        this.updateUI();
    },
    
    updateUI() {
        document.getElementById('score-val').textContent = this.score;
        const m = Math.floor(this.timeLeft / 60);
        const s = this.timeLeft % 60;
        document.getElementById('time-val').textContent = 
            `${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
    },
    
    showModal(show, title, desc, btnText) {
        const el = document.getElementById('game-modal');
        if(show) {
            if(title) document.getElementById('modal-title').textContent = title;
            if(desc) document.getElementById('modal-desc').textContent = desc;
            if(btnText) document.getElementById('modal-btn').textContent = btnText;
            el.classList.add('visible');
        } else {
            el.classList.remove('visible');
        }
    },
    
    showNotification(text) {
        const el = document.getElementById('notification');
        el.textContent = text;
        el.classList.remove('show');
        void el.offsetWidth;
        el.classList.add('show');
        setTimeout(() => el.classList.remove('show'), 2000);
    }
};

window.onload = () => App.init();
