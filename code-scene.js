(() => {
    const canvas = document.getElementById('codeScene');
    const hero = canvas?.closest('.hero');
    const context = canvas?.getContext('2d');
    if (!canvas || !hero || !context) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let palette;
    function updatePalette() {
        const styles = getComputedStyle(document.documentElement);
        const value = (name) => styles.getPropertyValue(`--scene-${name}`).trim();
        palette = {
            primary: value('primary'), secondary: value('secondary'),
            highlight: value('highlight'), grid: value('grid'), glow: value('glow'),
            light: document.documentElement.dataset.theme === 'light',
        };
    }
    updatePalette();
    const tokens = ['const', '=>', '{}', '</>', '0x', 'int', 'fn', '[]', '01', 'return', '.NET', '::', 'async', 'await', 'var'];
    let seed = 4217;
    const random = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const smooth = (value) => {
        const t = clamp(value);
        return t * t * (3 - 2 * t);
    };
    const mix = (a, b, t) => a + (b - a) * t;
    const interpolate = (a, b, t) => ({
        x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t),
    });

    // Each floor is rotated and tapered to give the assembled tower depth.
    const floors = Array.from({ length: 6 }, (_, level) => {
        const radius = 1.25 - level * 0.095;
        const angle = level * 0.095;
        return Array.from({ length: 4 }, (_, corner) => {
            const a = Math.PI / 4 + corner * Math.PI / 2 + angle;
            return {
                x: Math.cos(a) * radius * Math.SQRT2,
                y: -1.65 + level * 0.66,
                z: Math.sin(a) * radius * Math.SQRT2,
            };
        });
    });
    const segments = [];
    const addSegment = (a, b, level, kind = 'edge') => segments.push({ a, b, level, kind });
    floors.forEach((floor, level) => {
        floor.forEach((point, corner) => {
            addSegment(point, floor[(corner + 1) % 4], level);
            if (level > 0) {
                addSegment(floors[level - 1][corner], point, level);
                if (corner % 2 === level % 2) {
                    addSegment(floors[level - 1][corner], floor[(corner + 1) % 4], level, 'brace');
                }
            }
        });
    });
    const apex = { x: 0, y: 2.15, z: 0 };
    floors[5].forEach((point) => addSegment(point, apex, 5, 'brace'));
    addSegment({ x: 0, y: -1.65, z: 0 }, apex, 3, 'core');

    const fragments = Array.from({ length: 155 }, (_, index) => {
        const segment = segments[Math.floor(random() * segments.length)];
        return {
            target: interpolate(segment.a, segment.b, random()),
            origin: { x: (random() - 0.5) * 10, y: (random() - 0.5) * 6.8, z: (random() - 0.5) * 5 },
            start: 0.015 + random() * 0.48,
            duration: 0.2 + random() * 0.12,
            phase: random() * Math.PI * 2,
            token: tokens[index % tokens.length],
            size: 10 + random() * 4,
            colorIndex: index % 4 === 0 ? 'highlight' : index % 3 === 0 ? 'secondary' : 'primary',
        };
    });
    const stars = Array.from({ length: 85 }, () => ({ x: random(), y: random(), size: 0.6 + random() * 1.3, phase: random() * 6 }));

    let width = 0;
    let height = 0;
    let elapsed = 0;
    let lastFrame = 0;
    let frame = 0;
    let inView = true;
    let pointerX = 0;
    let pointerY = 0;
    let tiltX = 0;
    let tiltY = 0;

    function draw(time, still = false) {
        if (!width || !height) return;
        const cycle = still ? 0.82 : (time % 14) / 14;
        const fade = still ? 1 : 1 - smooth((cycle - 0.89) / 0.11);
        const centerX = width * 0.51;
        const centerY = height * 0.49;
        const scale = Math.min(width / 6.3, height / 5.6);
        tiltX += ((still ? 0 : pointerX) - tiltX) * 0.045;
        tiltY += ((still ? 0 : pointerY) - tiltY) * 0.045;
        const yaw = -0.55 + (still ? 0.35 : time * 0.055) + tiltX * 0.22;
        const pitch = 0.32 + tiltY * 0.12;
        const cy = Math.cos(yaw), sy = Math.sin(yaw);
        const cp = Math.cos(pitch), sp = Math.sin(pitch);

        function project(point) {
            const x = point.x * cy + point.z * sy;
            const z = -point.x * sy + point.z * cy;
            const y = point.y * cp - z * sp;
            const depth = point.y * sp + z * cp;
            const perspective = 8 / (8 - depth);
            return { x: centerX + x * scale * perspective, y: centerY - y * scale * perspective, z: depth, perspective };
        }

        function line(a, b, color, lineWidth) {
            const p = project(a), q = project(b);
            context.beginPath();
            context.moveTo(p.x, p.y);
            context.lineTo(q.x, q.y);
            context.strokeStyle = color;
            context.lineWidth = lineWidth;
            context.stroke();
        }

        context.clearRect(0, 0, width, height);
        const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, scale * 2.7);
        glow.addColorStop(0, `rgba(${palette.glow},${palette.light ? 0.2 : 0.24})`);
        glow.addColorStop(0.48, `rgba(${palette.secondary},0.09)`);
        glow.addColorStop(1, `rgba(${palette.glow},0)`);
        context.fillStyle = glow;
        context.fillRect(0, 0, width, height);

        stars.forEach((star) => {
            const opacity = 0.18 + 0.15 * Math.sin((still ? 0 : time * 0.7) + star.phase);
            context.fillStyle = `rgba(${palette.grid},${opacity})`;
            context.fillRect(star.x * width, star.y * height, star.size, star.size);
        });

        // A projected floor grid anchors the tower in the same 3D space.
        for (let i = -5; i <= 5; i++) {
            const n = i * 0.55;
            line({ x: n, y: -1.9, z: -2.75 }, { x: n, y: -1.9, z: 2.75 }, `rgba(${palette.grid},0.22)`, 0.7);
            line({ x: -2.75, y: -1.9, z: n }, { x: 2.75, y: -1.9, z: n }, `rgba(${palette.grid},0.22)`, 0.7);
        }

        // The glass walls and illuminated windows appear as each floor is built.
        const walls = [];
        for (let level = 1; level < floors.length; level++) {
            for (let side = 0; side < 4; side++) {
                const next = (side + 1) % 4;
                const corners = [floors[level - 1][side], floors[level - 1][next], floors[level][next], floors[level][side]];
                walls.push({ corners, level, side, depth: corners.reduce((sum, point) => sum + project(point).z, 0) / 4 });
            }
        }
        walls.sort((a, b) => a.depth - b.depth).forEach(({ corners, level, side }) => {
            const opacity = smooth((cycle - (0.18 + level * 0.075 + side * 0.008)) / 0.14) * fade;
            if (opacity <= 0) return;
            const [a, b, c, d] = corners;
            const onWall = (u, v) => interpolate(interpolate(a, b, u), interpolate(d, c, u), v);
            const polygon = (points) => {
                const projected = points.map(project);
                context.beginPath();
                projected.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
                context.closePath();
            };
            polygon(corners);
            context.fillStyle = `rgba(${palette.secondary},${0.18 * opacity})`;
            context.fill();
            for (let column = 0; column < 5; column++) {
                for (let row = 0; row < 2; row++) {
                    const u = 0.07 + column * 0.18;
                    const v = 0.15 + row * 0.38;
                    polygon([onWall(u, v), onWall(u + 0.12, v), onWall(u + 0.12, v + 0.22), onWall(u, v + 0.22)]);
                    const lit = (column + row * 2 + side + level) % 4 !== 0;
                    context.fillStyle = lit ? `rgba(${palette.primary},${0.3 * opacity})` : `rgba(${palette.secondary},${0.12 * opacity})`;
                    context.fill();
                }
            }
        });

        floors.forEach((floor, level) => {
            const opacity = smooth((cycle - (0.18 + level * 0.075)) / 0.16) * fade;
            if (opacity <= 0) return;
            const points = floor.map(project);
            context.beginPath();
            points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
            context.closePath();
            context.fillStyle = `rgba(${palette.primary},${0.07 * opacity})`;
            context.fill();
        });

        segments.forEach(({ a, b, level, kind }) => {
            const progress = smooth((cycle - (0.16 + level * 0.075)) / 0.14);
            const opacity = progress * fade;
            if (opacity <= 0) return;
            const end = interpolate(a, b, progress);
            const color = kind === 'core' ? palette.highlight : kind === 'brace' ? palette.secondary : palette.primary;
            context.save();
            context.shadowColor = `rgba(${color},${0.8 * opacity})`;
            context.shadowBlur = kind === 'brace' ? 5 : 12;
            line(a, end, `rgba(${color},${0.9 * opacity})`, kind === 'edge' ? 1.7 : 1.05);
            context.restore();
        });

        context.textBaseline = 'middle';
        context.textAlign = 'center';
        fragments.forEach((fragment) => {
            const local = clamp((cycle - fragment.start) / fragment.duration);
            const progress = smooth(local);
            const drift = still ? 0 : Math.sin(time * 0.8 + fragment.phase) * 0.3;
            const origin = { x: fragment.origin.x + drift, y: fragment.origin.y + drift * 0.5, z: fragment.origin.z };
            const position = interpolate(origin, fragment.target, progress);
            position.y += Math.sin(progress * Math.PI) * 0.45;
            const point = project(position);
            const opacity = (0.45 + 0.3 * Math.sin(fragment.phase + (still ? 0 : time * 1.5))) * fade * (1 - progress * 0.38);
            if (!still && local > 0.04 && local < 0.95) {
                const previous = interpolate(origin, fragment.target, smooth(local - 0.075));
                previous.y += Math.sin(smooth(local - 0.075) * Math.PI) * 0.45;
                const tail = project(previous);
                context.beginPath();
                context.moveTo(tail.x, tail.y);
                context.lineTo(point.x, point.y);
                context.strokeStyle = `rgba(${palette[fragment.colorIndex]},${opacity * 0.45})`;
                context.lineWidth = 1;
                context.stroke();
            }
            context.font = `500 ${Math.max(8, fragment.size * point.perspective)}px monospace`;
            context.fillStyle = `rgba(${palette[fragment.colorIndex]},${opacity})`;
            context.fillText(fragment.token, point.x, point.y);
        });
    }

    function resize() {
        const bounds = canvas.getBoundingClientRect();
        width = bounds.width;
        height = bounds.height;
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw(elapsed, reducedMotion.matches);
    }

    function animate(timestamp) {
        frame = 0;
        if (reducedMotion.matches || document.hidden || !inView) return;
        if (!lastFrame) lastFrame = timestamp;
        const delta = timestamp - lastFrame;
        if (delta >= 30) {
            elapsed += Math.min(delta, 100) / 1000;
            lastFrame = timestamp;
            draw(elapsed);
        }
        frame = window.requestAnimationFrame(animate);
    }

    function syncAnimation() {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        lastFrame = 0;
        if (reducedMotion.matches) {
            draw(0, true);
        } else if (!document.hidden && inView) {
            frame = window.requestAnimationFrame(animate);
        }
    }

    hero.addEventListener('pointermove', (event) => {
        const bounds = hero.getBoundingClientRect();
        pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
        pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    });
    hero.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
    document.addEventListener('visibilitychange', syncAnimation);
    document.addEventListener('site-theme-change', () => {
        updatePalette();
        if (reducedMotion.matches) draw(0, true);
    });
    reducedMotion.addEventListener('change', syncAnimation);
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            inView = entry.isIntersecting;
            syncAnimation();
        }).observe(hero);
    }
    resize();
    syncAnimation();
})();
