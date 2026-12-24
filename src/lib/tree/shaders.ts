// shaders.ts — GLSL for the tree. Colours are authored and output in sRGB
// (no colour-space chunk), so a hex in season.ts is the hex on screen.

/** Three flat-ish bands of light with soft edges: gouache, not plastic. */
const LIGHT = /* glsl */ `
	uniform vec3 uSky;
	uniform vec3 uShade;
	uniform float uNight, uHaze;
	vec3 paint(vec3 base, float l, float dist) {
		float mid = smoothstep(0.34, 0.44, l);
		float lit = smoothstep(0.68, 0.78, l);
		vec3 shade = mix(base * 0.62, uShade, 0.34);
		vec3 c = mix(shade, base, mid);
		c = mix(c, min(base * 1.14 + 0.05, 1.0), lit);
		c = mix(c, c * vec3(0.66, 0.70, 0.90), uNight * 0.28);
		return mix(c, uSky, clamp((dist - uHaze) / 90.0, 0.0, 0.32));
	}
`;

/** The felled half: everything above the saw cut swings about it and lands. */
const FELL = /* glsl */ `
	uniform float uCut, uFell, uCutY;
	uniform vec2 uFall;
	vec3 topple(vec3 p, vec3 rest) {
		if (uCut < 0.5 || (rest.y < uCutY && length(rest.xz) < 1.6)) return p;
		float a = uFell * 1.5, c = cos(a), s = sin(a);
		vec3 r = p - vec3(0.0, uCutY, 0.0);
		float along = dot(r.xz, uFall);
		r.xz += uFall * (r.y * s + along * c - along + 1.2 * uFell);
		r.y = r.y * c - along * s + uCutY * (1.0 - 0.66 * uFell);
		r.y = max(r.y, 0.05 * uFell);
		return r;
	}
`;

export const LEAF_VERT = /* glsl */ `
	${FELL}
	attribute vec3 iPos;
	attribute vec3 iOut;
	attribute vec3 iColor;
	attribute vec4 iMeta; // size, week, depth, rand
	uniform float uWeek, uTime, uGust, uRegrow, uShadow, uHot, uGold;
	uniform vec3 uGoldColor;
	uniform float uBare;
	uniform vec3 uSun;
	attribute float iCluster;
	varying vec3 vColor;
	varying float vLight, vDist;

	mat3 spin(float r) {
		float a = r * 6.2831, b = fract(r * 17.13) * 6.2831, c = fract(r * 5.71) * 6.2831;
		float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
		return mat3(ca*cb, sa*cb, -sb, ca*sb*sc - sa*cc, sa*sb*sc + ca*cc, cb*sc, ca*sb*cc + sa*sc, sa*sb*cc - ca*sc, cb*cc);
	}
	void main() {
		float size = iMeta.x, week = iMeta.y, depth = iMeta.z, rand = iMeta.w;
		float grown = smoothstep(0.0, 0.8, uWeek - week);
		float pop = grown * (1.0 + 0.35 * sin(grown * 3.1416));
		float regrow = smoothstep(rand * 0.6, rand * 0.6 + 0.4, uRegrow);
		float s = size * pop * regrow * mix(1.0, 0.0, uBare);
		vec3 p = iPos;
		float wind = sin(uTime * 1.1 + iPos.x * 0.5 + iPos.y * 0.35) * 0.5 + sin(uTime * 2.3 + rand * 6.28) * 0.25;
		p.x += wind * 0.045 * (0.4 + depth);
		p.z += wind * 0.03;
		float f = smoothstep(rand * 0.45, rand * 0.45 + 0.55, uGust);
		float drop = f * f;
		p.x += f * (3.0 + rand * 7.0) + sin(f * 9.0 + rand * 20.0) * 0.7 * f;
		p.z += sin(f * 6.0 + rand * 31.0) * 1.4 * f;
		p.y = mix(p.y, 0.05, drop);
		mat3 m = spin(rand + f * 1.5 + wind * 0.02);
		vec3 v = m * (position * s);
		vec3 n = normalize(m * normal);
		n *= sign(dot(n, iOut) + 0.0001);
		n = normalize(iOut * 1.1 + n * 0.55);
		vec3 w = topple(p + v, iPos);
		if (uShadow > 0.5) {
			w.xz -= uSun.xz / uSun.y * w.y;
			w.y = 0.012;
		}
		vec4 mv = viewMatrix * vec4(w, 1.0);
		vLight = dot(n, uSun) * 0.5 + 0.5 - (1.0 - depth) * 0.3;
		vDist = -mv.z;
		float hot = step(abs(iCluster - uHot), 0.5);
		vec3 own = mix(iColor, uGoldColor * (0.82 + 0.36 * fract(rand * 7.3)), smoothstep(rand * 0.5, rand * 0.5 + 0.5, uGold));
		vColor = mix(own * (0.93 + 0.14 * rand), vec3(1.0), hot * 0.28);
		gl_Position = projectionMatrix * mv;
	}
`;

export const LEAF_FRAG = /* glsl */ `
	${LIGHT}
	uniform float uShadow;
	uniform vec3 uShadowColor;
	varying vec3 vColor;
	varying float vLight, vDist;
	void main() {
		gl_FragColor = vec4(uShadow > 0.5 ? uShadowColor : paint(vColor, vLight, vDist), 1.0);
	}
`;

export const WOOD_VERT = /* glsl */ `
	${FELL}
	attribute vec3 aCentre;
	attribute float aWeek;
	uniform float uWeek, uWeeks, uShadow, uTime;
	uniform vec3 uSun;
	varying float vLight, vDist, vGrain, vKerf;
	void main() {
		float grown = smoothstep(-0.1, 0.9, uWeek - aWeek);
		float age = clamp((uWeek - aWeek) / max(uWeeks * 0.55, 1.0), 0.0, 1.0);
		vec3 w = mix(aCentre, position, grown * mix(0.34, 1.0, age));
		w.x += sin(uTime * 1.1 + w.x * 0.5 + w.y * 0.35) * 0.02 * smoothstep(2.0, 10.0, w.y);
		w = topple(w, aCentre);
		vKerf = (length(aCentre.xz) < 1.6 && uCut > 0.5) ? aCentre.y - uCutY : 9.0;
		if (uShadow > 0.5) {
			w.xz -= uSun.xz / uSun.y * w.y;
			w.y = 0.011;
		}
		vec4 mv = viewMatrix * vec4(w, 1.0);
		vLight = dot(normalize(normal), uSun) * 0.5 + 0.5;
		vGrain = atan(position.z - aCentre.z, position.x - aCentre.x) * 5.0 + position.y * 1.7;
		vDist = -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

export const WOOD_FRAG = /* glsl */ `
	${LIGHT}
	uniform vec3 uWood, uShadowColor;
	uniform float uShadow;
	varying float vLight, vDist, vGrain, vKerf;
	void main() {
		if (abs(vKerf) < 0.029) discard;
		float g = sin(vGrain) * 0.5 + sin(vGrain * 2.3 + 1.7) * 0.5;
		vec3 c = paint(uWood, vLight + g * 0.022, vDist);
		gl_FragColor = vec4(uShadow > 0.5 ? uShadowColor : c, 1.0);
	}
`;

export const BERRY_VERT = /* glsl */ `
	${FELL}
	attribute vec3 iPos;
	attribute float iWeek;
	uniform float uWeek, uGust, uRegrow, uBare;
	uniform vec3 uSun;
	varying float vLight, vDist;
	void main() {
		float s = 0.066 * smoothstep(0.0, 0.8, uWeek - iWeek) * uRegrow * (1.0 - uBare);
		vec3 w = topple(iPos + position * s, iPos);
		vec4 mv = viewMatrix * vec4(w, 1.0);
		vLight = dot(normalize(position), uSun) * 0.5 + 0.5;
		vDist = -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

export const BERRY_FRAG = /* glsl */ `
	${LIGHT}
	uniform vec3 uBerry;
	varying float vLight, vDist;
	void main() { gl_FragColor = vec4(paint(uBerry, vLight, vDist), 1.0); }
`;

export const GROUND_VERT = /* glsl */ `
	varying vec3 vPos;
	void main() { vPos = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;

export const GROUND_FRAG = /* glsl */ `
	uniform vec3 uGround, uSky;
	varying vec3 vPos;
	void main() {
		float far = smoothstep(18.0, 95.0, length(vPos.xz));
		gl_FragColor = vec4(mix(uGround, uSky, far * 0.9), 1.0);
	}
`;

/** Snow in winter, leaves in autumn, petals in spring, drifting seed in summer. */
export const AIR_VERT = /* glsl */ `
	attribute vec4 aSeed;
	uniform float uTime, uSpeed, uAir, uPx;
	uniform vec3 uFocus;
	varying float vA;
	void main() {
		float h = 26.0;
		vec3 p = vec3((aSeed.x - 0.5) * 34.0, 0.0, (aSeed.z - 0.5) * 34.0);
		float y = mod(aSeed.y * h - uTime * uSpeed * (0.5 + aSeed.w), h);
		p.y = uFocus.y - h * 0.5 + y;
		p.x += sin(uTime * 0.6 + aSeed.w * 40.0) * 0.9;
		p.z += cos(uTime * 0.45 + aSeed.w * 25.0) * 0.7;
		vec4 mv = viewMatrix * vec4(p, 1.0);
		vA = step(aSeed.w, uAir) * step(0.05, p.y) * smoothstep(0.0, 3.0, y) * smoothstep(h, h - 3.0, y);
		gl_PointSize = min(uPx * (0.05 + 0.07 * aSeed.x) / max(-mv.z, 1.0), uPx * 0.0052);
		gl_Position = projectionMatrix * mv;
	}
`;

export const AIR_FRAG = /* glsl */ `
	uniform vec3 uAirColor;
	varying float vA;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		if (d > 0.5 || vA < 0.02) discard;
		gl_FragColor = vec4(uAirColor, vA * 0.9);
	}
`;

/** The two sawn faces. uTop picks the one that leaves with the tree. */
export const FACE_VERT = /* glsl */ `
	${FELL}
	attribute vec3 aColor;
	attribute vec2 aBand;
	uniform vec4 uFace; // centre, radius
	uniform float uTop;
	varying vec3 vColor;
	varying vec2 vBand;
	varying float vDist;
	void main() {
		vec3 w = uFace.xyz + position * uFace.w;
		w.y += uTop * 0.06;
		w = topple(w, vec3(0.0, uCutY + (uTop - 0.5), 0.0));
		vec4 mv = viewMatrix * vec4(w, 1.0);
		vColor = aColor;
		vBand = aBand;
		vDist = -mv.z;
		gl_Position = projectionMatrix * mv;
	}
`;

export const FACE_FRAG = /* glsl */ `
	${LIGHT}
	uniform float uRing;
	varying vec3 vColor;
	varying vec2 vBand;
	varying float vDist;
	void main() {
		float hot = step(abs(vBand.x - uRing), 0.4) * step(-0.5, uRing);
		float line = smoothstep(0.80, 0.96, vBand.y) * step(-0.5, vBand.x);
		vec3 c = mix(vColor, vec3(0.24, 0.17, 0.22), line * 0.6);
		c = mix(c, vec3(1.0), hot * 0.45 * (1.0 - line));
		if (uRing > -0.5 && hot < 0.5) c = mix(c, vec3(0.24, 0.17, 0.22), 0.16);
		gl_FragColor = vec4(paint(c, 0.6, vDist), 1.0);
	}
`;

/** A flock that leaves the crown: out, up and gone in six seconds. */
export const BIRD_VERT = /* glsl */ `
	attribute vec4 aSeed;
	uniform float uFlock, uCrown;
	varying float vWing;
	void main() {
		float t = max(0.0, uFlock - aSeed.x * 0.7);
		float a = aSeed.y * 6.2831 + t * (0.55 + 0.3 * aSeed.z);
		float r = 1.5 + t * t * 0.55 + t * 1.3;
		vec3 p = vec3(cos(a) * r, uCrown * (0.45 + 0.4 * aSeed.w) + t * 1.5 + sin(t * 2.0 + aSeed.w * 9.0) * 0.35, sin(a) * r);
		vec2 go = normalize(vec2(-sin(a), cos(a)) + vec2(cos(a), sin(a)) * 0.9);
		vec3 v = position;
		v.y += abs(position.x) * sin(uFlock * 15.0 + aSeed.x * 40.0) * 0.75;
		float s = 0.62 * step(0.001, t) * smoothstep(6.5, 5.0, uFlock);
		vec3 w = p + s * (vec3(go.y, 0.0, -go.x) * v.x + vec3(0.0, v.y, 0.0) + vec3(go.x, 0.0, go.y) * v.z);
		vWing = v.y;
		gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
	}
`;

export const BIRD_FRAG = /* glsl */ `
	uniform vec3 uShade;
	uniform float uNight;
	varying float vWing;
	void main() { gl_FragColor = vec4(mix(uShade * 0.7, vec3(0.86, 0.89, 0.97), uNight) + vWing * 0.12, 1.0); }
`;
