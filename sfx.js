/* ====================================================
   ÂM THANH - tổng hợp trực tiếp bằng Web Audio (không cần file mp3)
   Phong cách nhẹ nhàng / ASMR: sóng sine mềm, chuông thuỷ tinh, gõ gỗ,
   giọt nước, thêm hồi âm (reverb) và lọc bớt âm chói.
   SFX.play('pop') | SFX.setMuted(true) | SFX.isMuted()
   ==================================================== */
(function () {
    const KEY = 'tinhdiem4-tat-tieng';
    let ctx = null;
    let bus = null;      // mọi âm đổ vào đây
    let noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}

    // Hồi âm tự sinh: nhiễu tắt dần ~2 giây, hai tai lệch nhau cho cảm giác "rộng"
    function makeReverb(c) {
        const len = Math.floor(c.sampleRate);
        const buf = c.createBuffer(2, len, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const d = buf.getChannelData(ch);
            let decay = 1;
            const factor = Math.exp(Math.log(0.0001) / len);
            for (let i = 0; i < len; i++) {
                d[i] = (Math.random() * 2 - 1) * decay;
                decay *= factor;
            }
        }
        const conv = c.createConvolver();
        conv.buffer = buf;
        return conv;
    }

    // Trình duyệt chỉ cho phát tiếng sau khi người dùng chạm/bấm lần đầu
    function ensure() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            ctx = new AC();

            const master = ctx.createGain();
            master.gain.value = 0.9;
            // Cắt bớt âm chói để nghe êm tai
            const soft = ctx.createBiquadFilter();
            soft.type = 'lowpass';
            soft.frequency.value = 7000;
            soft.Q.value = 0.4;
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -18;
            comp.ratio.value = 3;
            master.connect(soft);
            soft.connect(comp);
            comp.connect(ctx.destination);

            bus = ctx.createGain();
            bus.connect(master);
            // Nhánh hồi âm
            const send = ctx.createGain();
            send.gain.value = 0.32;
            const addReverb = () => {
                const verb = makeReverb(ctx);
                bus.connect(send);
                send.connect(verb);
                verb.connect(master);
            };
            if (window.requestIdleCallback) window.requestIdleCallback(addReverb);
            else setTimeout(addReverb, 0);
        }
        if (ctx.state === 'suspended') ctx.resume();
        return ctx;
    }

    function noise() {
        if (!noiseBuf) {
            noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const data = noiseBuf.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        return noiseBuf;
    }

    // Một nốt sine: f (Hz) trượt về `to` trong d giây, t = độ trễ, a = thời gian vào (êm)
    function tone(o) {
        const s = ctx.currentTime + (o.t || 0);
        const d = o.d || 0.1;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = o.type || 'sine';
        osc.frequency.setValueAtTime(o.f, s);
        if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, s + (o.slide || d));
        g.gain.setValueAtTime(0.0001, s);
        g.gain.linearRampToValueAtTime(o.v || 0.15, s + (o.a || 0.008));
        g.gain.exponentialRampToValueAtTime(0.0001, s + d);
        osc.connect(g);
        g.connect(bus);
        osc.start(s);
        osc.stop(s + d + 0.03);
    }

    // Chuông thuỷ tinh / music box: nốt chính + hai họa âm tắt nhanh hơn
    function bell(f, t, v, d) {
        d = d || 1.1;
        tone({ f, t, v, d, a: 0.004 });
        tone({ f: f * 2.76, t, v: v * 0.22, d: d * 0.4, a: 0.003 });
        tone({ f: f * 5.4, t, v: v * 0.08, d: d * 0.2, a: 0.003 });
    }

    // Nhiễu lọc: tiếng gió, hơi thở, gõ gỗ nhẹ
    function hiss(o) {
        const s = ctx.currentTime + (o.t || 0);
        const d = o.d || 0.1;
        const src = ctx.createBufferSource();
        src.buffer = noise();
        const filter = ctx.createBiquadFilter();
        filter.type = o.type || 'bandpass';
        filter.Q.value = o.q || 1;
        filter.frequency.setValueAtTime(o.f, s);
        if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, s + d);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, s);
        g.gain.linearRampToValueAtTime(o.v || 0.1, s + (o.a || 0.004));
        g.gain.exponentialRampToValueAtTime(0.0001, s + d);
        src.connect(filter);
        filter.connect(g);
        g.connect(bus);
        src.start(s, Math.random() * 0.5);
        src.stop(s + d + 0.03);
    }

    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

    // Thang ngũ cung C: bấm kiểu gì nghe cũng hoà âm, không bao giờ "lạc tông"
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880;
    const C6 = 1046.5, D6 = 1174.7, E6 = 1318.5, G6 = 1568, A6 = 1760;
    const PENTA = [C5, D5, E5, G5, A5, C6, D6, E6];
    const PENTA_HI = [C6, D6, E6, G6, A6];

    const SOUNDS = {
        hop() {
            tone({ f: 440, to: 660, d: 0.16, v: 0.07, a: 0.01 });
        },
        // Bấm nút: tiếng gõ gỗ nhẹ "tok"
        click() {
            tone({ f: 560, to: 380, d: 0.09, v: 0.16, a: 0.003 });
            hiss({ f: 1400, d: 0.025, v: 0.04, type: 'lowpass' });
        },
        // Gõ phím: tiếng chạm khẽ, mỗi lần cao độ hơi khác
        key() {
            tone({ f: rnd(700, 950), to: 500, d: 0.045, v: 0.05, a: 0.002 });
            hiss({ f: 2200, d: 0.03, v: 0.025, type: 'lowpass' });
        },
        // Mở bảng: hai nốt chuông đi lên
        open() {
            bell(G5, 0, 0.07, 0.7);
            bell(C6, 0.08, 0.07, 0.9);
        },
        // Đóng bảng: hai nốt chuông đi xuống
        close() {
            bell(C6, 0, 0.06, 0.6);
            bell(G5, 0.08, 0.06, 0.8);
        },
        next() {
            bell(pick([E5, G5, A5]), 0, 0.08, 0.7);
        },
        // Copy link: "ting ting" thuỷ tinh
        copy() {
            bell(E6, 0, 0.08, 0.8);
            bell(A6, 0.1, 0.07, 1.0);
        },

        // Chạm bong bóng: ấn nhẹ vào mặt nước
        grab() {
            tone({ f: 240, to: 320, d: 0.14, v: 0.1, a: 0.02 });
        },
        // Bong bóng vỡ: giọt nước "bloop" + hơi xì khẽ
        pop() {
            const f = pick([520, 620, 700, 800, 940]);
            tone({ f, to: f * 2.4, d: 0.11, v: 0.17, a: 0.004 });
            tone({ f: f * 2, to: f * 4, d: 0.06, v: 0.04, a: 0.003 });
            hiss({ f: 3000, to: 1200, d: 0.09, v: 0.035, q: 0.8 });
        },
        // Thả bong bóng bay tiếp: hơi gió mỏng
        release() {
            hiss({ f: 500, to: 1500, d: 0.4, v: 0.05, q: 1.2, a: 0.1 });
        },

        // Con số bay: tiếng gió mềm lướt qua
        whoosh() {
            hiss({ f: 450, to: 1700, d: 0.45, v: 0.07, q: 1.2, a: 0.14 });
        },
        // Con số đáp xuống ô: giọt nước rơi nhẹ
        land() {
            tone({ f: 330, to: 220, d: 0.14, v: 0.1, a: 0.006 });
            bell(pick([G5, A5, C6]), 0.02, 0.025, 0.5);
        },
        // Mở màn hồi hộp: nhịp tim "thịch thịch" êm
        drum() {
            for (let i = 0; i < 3; i++) {
                const t = i * 0.55;
                tone({ f: 95, to: 48, d: 0.28, v: 0.3, a: 0.01, t });
                tone({ f: 85, to: 45, d: 0.26, v: 0.22, a: 0.01, t: t + 0.17 });
            }
        },
        // Bấm máy: marimba leo dần thang ngũ cung
        compute() {
            const run = [C5, D5, E5, G5, A5, C6, D6, E6, G6];
            run.forEach((f, i) => {
                tone({ f, d: 0.22, v: 0.07, a: 0.004, t: i * 0.2 });
                tone({ f: f * 4, d: 0.06, v: 0.02, a: 0.003, t: i * 0.2 });
            });
        },
        // Máy xèng đang quay: lách tách rất khẽ
        tick() {
            tone({ f: rnd(1000, 1400), to: 800, d: 0.025, v: 0.028, a: 0.002 });
        },
        // Từng chữ số chốt: "tộc" gỗ ấm
        lock() {
            tone({ f: 300, to: 170, d: 0.16, v: 0.17, a: 0.004 });
            hiss({ f: 1100, d: 0.04, v: 0.05, type: 'lowpass' });
        },
        // Đóng mộc: tiếng trầm sâu như chuông chùa, không gắt
        stamp() {
            tone({ f: 120, to: 42, d: 0.8, v: 0.4, a: 0.008 });
            hiss({ f: 500, to: 120, d: 0.3, v: 0.16, type: 'lowpass', q: 0.5 });
            bell(C5, 0.04, 0.07, 1.8);
            bell(G5, 0.06, 0.04, 1.8);
        },

        // Điểm giỏi: music box lấp lánh + hợp âm ngân dài
        cheer() {
            [C5, E5, G5, C6, E6, G6].forEach((f, i) => bell(f, i * 0.1, 0.1, 1.4));
            // hợp âm Cmaj ngân
            [C6, E6, G6].forEach((f) => tone({ f, t: 0.62, d: 2.2, v: 0.05, a: 0.25 }));
            // bụi sao lấp lánh rơi xuống
            for (let i = 0; i < 9; i++) {
                bell(pick(PENTA_HI) * 2, 0.7 + i * 0.12 + rnd(0, 0.06), rnd(0.015, 0.035), 0.8);
            }
        },
        // Điểm trung bình khá: hai nốt chuông dịu
        good() {
            bell(G5, 0, 0.09, 1.0);
            bell(C6, 0.16, 0.09, 1.4);
        },
        // Điểm thấp: ru nhẹ đi xuống, an ủi chứ không chê
        sad() {
            [E5, D5, C5].forEach((f, i) => {
                tone({ f, to: f * 0.99, d: 1.0, v: 0.085, a: 0.05, t: i * 0.38 });
                tone({ f: f / 2, d: 1.0, v: 0.04, a: 0.08, t: i * 0.38 });
            });
        },
        // Pháo giấy: "póc" khẽ rồi lấp lánh rơi
        party() {
            tone({ f: 420, to: 160, d: 0.1, v: 0.12, a: 0.003 });
            hiss({ f: 2500, to: 500, d: 0.18, v: 0.08, q: 0.6 });
            for (let i = 0; i < 6; i++) {
                bell(pick(PENTA_HI), 0.08 + i * 0.07, rnd(0.02, 0.04), 0.7);
            }
        },
        // Nhập sai: hai tiếng "bộp bộp" trầm nhẹ, không buzz
        error() {
            tone({ f: 250, to: 200, d: 0.16, v: 0.14, a: 0.01 });
            tone({ f: 210, to: 160, d: 0.22, v: 0.14, a: 0.01, t: 0.15 });
        }
    };

    // Chống một âm bị dội liên tục (VD: bấm label rồi input cùng nổ click)
    const lastPlayed = {};
    const MIN_GAP = { tick: 40, key: 25, pop: 30 };

    function play(name) {
        if (muted || !SOUNDS[name]) return;
        const now = performance.now();
        if (now - (lastPlayed[name] || 0) < (MIN_GAP[name] || 60)) return;
        lastPlayed[name] = now;
        try {
            if (!ensure()) return;
            SOUNDS[name]();
        } catch (e) {}
    }

    function setMuted(m) {
        muted = !!m;
        try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) {}
    }

    window.SFX = { play, setMuted, isMuted: () => muted };

    // Mở khoá âm thanh ở lần chạm đầu tiên
    ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => {
        document.addEventListener(ev, () => { if (!muted) ensure(); }, { once: true, passive: true });
    });

    // Bấm nút nào phát tiếng gì (nút không có trong bảng => "tok" thường)
    const BY_ID = {
        'btn-toggle-guide': 'open',
        'btn-settings': 'open',
        'btn-share': 'open',
        'btn-close-modal': 'close',
        'btn-close-settings': 'close',
        'btn-close-share': 'close',
        'btn-close-mode-pref': 'close',
        'install-toast-close': 'close',
        'tour-skip': 'close',
        'tour-next': 'next',
        'btn-copy-link': 'copy'
    };

    document.addEventListener('click', (e) => {
        const t = e.target;
        if (!t.closest) return;
        if (t.classList.contains('modal-backdrop')) { play('close'); return; }
        if (t.closest('.bubble')) return; // bong bóng có tiếng riêng
        const el = t.closest('button, a, label.mode-option');
        if (!el) return;
        play(BY_ID[el.id] || 'click');
    });

    document.addEventListener('input', (e) => {
        if (e.target.matches && e.target.matches('input[type="number"], input[type="text"], input:not([type])')) play('key');
    });

    // Công tắc Bật/Tắt âm trong modal tuỳ chỉnh
    document.querySelectorAll('input[name="sfx"]').forEach((radio) => {
        radio.checked = radio.value === (muted ? 'off' : 'on');
        radio.addEventListener('change', () => {
            setMuted(radio.value === 'off');
            if (!muted) play('open');
        });
    });
})();
