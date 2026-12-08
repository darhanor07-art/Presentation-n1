/* Only the three.js classes soul-tremor uses -> window.THREE (bundled by build_three.sh) */
export {
  WebGLRenderer, Scene, Group, Mesh, Object3D, OrthographicCamera, PerspectiveCamera,
  MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, SpriteMaterial, Sprite, Color, Vector2, Vector3, Euler, Matrix4,
  DoubleSide, FrontSide, AdditiveBlending, NormalBlending, RepeatWrapping, ClampToEdgeWrapping, LinearFilter,
  HemisphereLight, DirectionalLight, PointLight, Fog,
  BufferGeometry, BufferAttribute, LatheGeometry, TorusGeometry, SphereGeometry, CylinderGeometry, BoxGeometry, CapsuleGeometry,
  PlaneGeometry, CircleGeometry, Shape, ExtrudeGeometry, ConeGeometry,
  Texture, CanvasTexture, NoColorSpace, SRGBColorSpace
} from 'three';
