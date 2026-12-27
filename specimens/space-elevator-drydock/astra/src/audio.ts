export class Soundscape {
    private ctx?: AudioContext;
    private bus?: GainNode;
    private master?: GainNode;
    private noise?: AudioBuffer;
    private running = false;
    private nextPing = 0;
    private index = 0;
    get enabled() { return this.running; }
    private prepare() {
        if (this.ctx)
            return;
        const c = this.ctx = new AudioContext(), bus = this.bus = c.createGain();
        bus.gain.value = .56;
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.ratio.value = 5;
        comp.knee.value = 7;
        comp.attack.value = .008;
        comp.release.value = .25;
        const limit = c.createWaveShaper(), curve = new Float32Array(4097);
        for (let i = 0; i < curve.length; i++)
            curve[i] = .82 * Math.tanh(((i / (curve.length - 1)) * 2 - 1) / .82);
        limit.curve = curve;
        const master = this.master = c.createGain();
        master.gain.value = 0;
        bus.connect(comp).connect(limit).connect(master).connect(c.destination);
        const osc = (freq: number, amount: number, type: OscillatorType, detune = 0) => {
            const o = c.createOscillator(), g = c.createGain();
            o.type = type;
            o.frequency.value = freq;
            o.detune.value = detune;
            g.gain.value = amount;
            o.connect(g).connect(bus);
            o.start();
            return g;
        };
        const pad = osc(55, .235, 'sine');
        osc(82.4069, .13, 'sine', -3);
        osc(110, .103, 'sine', 3);
        osc(164.8138, .060, 'sine');
        osc(220, .019, 'triangle');
        const flutter = c.createOscillator(), mod = c.createGain();
        flutter.frequency.value = .095;
        mod.gain.value = .034;
        flutter.connect(mod).connect(pad.gain);
        flutter.start();
        const count = c.sampleRate * 4, buffer = this.noise = c.createBuffer(1, count, c.sampleRate), samples = buffer.getChannelData(0);
        let seed = 43, old = 0;
        for (let i = 0; i < count; i++) {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            old = (old + (seed / 2147483648 - 1) * .05) / 1.035;
            samples[i] = old * 3.6;
        }
        const src = c.createBufferSource(), filter = c.createBiquadFilter(), wind = c.createGain();
        src.buffer = buffer;
        src.loop = true;
        filter.type = 'bandpass';
        filter.frequency.value = 390;
        filter.Q.value = .84;
        wind.gain.value = .095;
        src.connect(filter).connect(wind).connect(bus);
        src.start();
        this.nextPing = c.currentTime + 1.7;
    }
    async set(on: boolean) {
        if (!on && !this.ctx)
            return;
        this.prepare();
        const c = this.ctx!;
        this.running = on;
        if (on && c.state !== 'running')
            await c.resume();
        const t = c.currentTime, g = this.master!.gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(on ? .75 : 0, t, on ? .33 : .13);
    }
    tick() {
        const c = this.ctx;
        if (!this.running || !c || c.currentTime < this.nextPing)
            return;
        const frequencies = [659.25, 880, 739.99, 1108.73, 554.37], frequency = frequencies[this.index % 5], t = c.currentTime;
        for (const [ratio, gain, decay] of [[1, .042, .56], [2.76, .015, .25]]) {
            const o = c.createOscillator(), g = c.createGain();
            o.frequency.value = frequency * ratio;
            g.gain.setValueAtTime(.0001, t);
            g.gain.exponentialRampToValueAtTime(gain, t + .015);
            g.gain.exponentialRampToValueAtTime(.0001, t + decay);
            o.connect(g).connect(this.bus!);
            o.start(t);
            o.stop(t + decay + .05);
            o.onended = () => { o.disconnect(); g.disconnect(); };
        }
        this.index++;
        this.nextPing = t + 2.15 + 1.2 * (.5 + .5 * Math.sin(this.index * 3.79));
    }
    ignite() {
        if (!this.running || !this.ctx)
            return;
        const c = this.ctx, t = c.currentTime;
        [55, 82.4069, 110].forEach((freq, i) => {
            const o = c.createOscillator(), g = c.createGain();
            o.type = i === 1 ? 'triangle' : 'sine';
            o.frequency.setValueAtTime(freq * .50, t);
            o.frequency.exponentialRampToValueAtTime(freq * 2, t + 2.7 + i * .1);
            o.frequency.exponentialRampToValueAtTime(freq, t + 6.8);
            g.gain.setValueAtTime(.0001, t);
            g.gain.exponentialRampToValueAtTime(.104 - i * .020, t + 2.53);
            g.gain.setTargetAtTime(.026, t + 4.23, .81);
            g.gain.exponentialRampToValueAtTime(.0001, t + 7.67);
            o.connect(g).connect(this.bus!);
            o.start();
            o.stop(t + 7.75);
            o.onended = () => { o.disconnect(); g.disconnect(); };
        });
        const src = c.createBufferSource(), bp = c.createBiquadFilter(), gain = c.createGain();
        src.buffer = this.noise!;
        src.loop = true;
        bp.type = 'lowpass';
        bp.frequency.setValueAtTime(130, t + 1.7);
        bp.frequency.exponentialRampToValueAtTime(1600, t + 3.18);
        bp.frequency.exponentialRampToValueAtTime(165, t + 7);
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.exponentialRampToValueAtTime(.61, t + 2.95);
        gain.gain.setTargetAtTime(.24, t + 4.19, .46);
        gain.gain.exponentialRampToValueAtTime(.0001, t + 7.3);
        src.connect(bp).connect(gain).connect(this.bus!);
        src.start(t + 1.6);
        src.stop(t + 7.4);
        src.onended = () => { src.disconnect(); bp.disconnect(); gain.disconnect(); };
    }
}
