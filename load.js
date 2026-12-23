// 사진, 모델 불러오기. 한 번 받은 것은 다시 받지 않는다.
import * as THREE from 'three'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { RGBELoader } from './vendor/RGBELoader.js'

const T = new THREE.TextureLoader(), G = new GLTFLoader(), H = new RGBELoader(), hold = new Map()
let want = 0, got = 0; export let onProgress = { f: null }
const once = (k, f) => { if (!hold.has(k)) { want++; const p = f().finally(() => { got++; onProgress.f?.(got / want) }); hold.set(k, p); p.catch(() => hold.delete(k)) } return hold.get(k) }
export const tex = (u, { data = false, flip = true, rep } = {}) => once(u, () => T.loadAsync(u).then((t) => { t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData.keep = true; return t }))
export const glb = (u) => once(u, () => G.loadAsync(u))
export const hdr = (u) => once(u, () => H.loadAsync(u).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; return t }))
export const json = (u) => once(u, () => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json() }))
