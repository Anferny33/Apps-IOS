// Technikprobe: Lädt ein 3D-Modell mit eingebetteter WebP-Textur auf diesem Gerät?
import { GLTFLoader, TextureLoader } from '../vendor/three.min.js';

/** Ruft `use(geometrie, material)` auf und liefert einen kurzen Satz für die Anzeige. */
export async function probe(url, use) {
  try {
    const loader = new GLTFLoader();
    // Bilder über ein <img> laden: Der abgeschottete Rahmen des Links erlaubt das, den sonst üblichen Weg vielleicht nicht
    loader.register(parser => { parser.textureLoader = new TextureLoader(parser.options.manager); return { name: 'bilder' }; });
    const gltf = await loader.loadAsync(url);
    let mesh = null; gltf.scene.traverse(o => { mesh ??= o.isMesh ? o : null; });
    if (!mesh) return 'Modell leer';
    use(mesh.geometry, mesh.material);
    return mesh.material.map?.image?.width ? 'Modell ok' : 'Modell ok, Bild fehlt';
  } catch (e) { return `Modell lädt nicht (${String(e?.message ?? e).slice(0, 60)})`; }
}
