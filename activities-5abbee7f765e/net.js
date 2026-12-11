// Zhengji Experimental Primary School, court row d=7.9, positive-u hoop.
const PRACTICE_RIM = Object.freeze({
  center: [-72.14412757971529, 3.08, -94.43564917907408],
  ringRadius: .216,
  tubeRadius: .009,
  ballRadius: .120,
  u: [.9821630526012212, .18803121577294254],
});

function createPracticeNet(T, scene) {
  const [courtX, height, courtZ] = PRACTICE_RIM.center;
  const {ringRadius, tubeRadius, ballRadius, u} = PRACTICE_RIM;
  const root = new T.Group();
  root.name = 'Primary practice hoop and woven net';
  root.position.set(courtX,height,courtZ);
  root.visible = false;
  scene.add(root);

  const red = new T.MeshStandardMaterial({color:0xc4492f, roughness:.46, metalness:.28});
  const cord = new T.MeshStandardMaterial({color:0xf1ebdb, roughness:.86, metalness:0});
  const rim = new T.Mesh(new T.TorusGeometry(ringRadius,tubeRadius,10,64),red);
  rim.name = 'Round steel rim';
  rim.rotation.x = Math.PI/2;
  rim.castShadow = true;
  root.add(rim);

  // The old rim already meets the front face of the existing board at +u*.225.
  // A short welded tongue makes that connection legible without moving the board.
  const mount = new T.Mesh(new T.BoxGeometry(.031,.025,.086),red);
  mount.position.set(u[0]*.220,-.010,u[1]*.220);
  mount.rotation.y = -Math.atan2(u[1],u[0]);
  mount.name = 'Rim mounting tongue';
  root.add(mount);

  const rows = [[-.011,.215],[-.083,.187],[-.164,.166],[-.243,.149],[-.323,.135],[-.406,.132]];
  const columns = 12;
  const nodes = [];
  const segments = [];
  const turn = Math.atan2(u[1],u[0]);
  for (let row=0; row<rows.length; row++) {
    const [h,radius] = rows[row];
    for (let col=0; col<columns; col++) {
      const angle = Math.PI*2*(col+.5*(row%2))/columns+turn;
      nodes.push([Math.cos(angle)*radius,h,Math.sin(angle)*radius]);
      const i = row*columns+col;
      if (row===rows.length-1) {
        segments.push([i,row*columns+(col+1)%columns,false]);
      } else {
        const next = (row+1)*columns;
        segments.push([i,next+col,true]);
        const adjacent = (col+(row%2===0 ? columns-1 : 1))%columns;
        segments.push([i,next+adjacent,true]);
      }
    }
  }

  const tubeSides = 5;
  const verticesPerTube = 3*tubeSides;
  const positions = new Float32Array(segments.length*verticesPerTube*3);
  const normals = new Float32Array(positions.length);
  const index = [];
  for (let n=0; n<segments.length; n++) {
    for (let strip=0; strip<2; strip++) {
      const start = n*verticesPerTube + strip*tubeSides;
      for (let side=0; side<tubeSides; side++) {
        const a = start+side;
        const b = start+(side+1)%tubeSides;
        index.push(a,b,a+tubeSides,b,b+tubeSides,a+tubeSides);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('normal',new T.BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage));
  geometry.setIndex(index);
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0,-.2,0),.34);
  const net = new T.Mesh(geometry,cord);
  net.name = 'Open diamond-mesh basketball net';
  root.add(net);

  const knots = new T.InstancedMesh(new T.SphereGeometry(.00365,6,4),cord,nodes.length);
  knots.name = 'Basketball net knots';
  knots.instanceMatrix.setUsage(T.DynamicDrawUsage);
  knots.boundingSphere = geometry.boundingSphere.clone();
  root.add(knots);
  const knotMatrix = new T.Matrix4();
  const points = nodes.map(()=>new T.Vector3());
  const work = new T.Vector3();
  const placed = new T.Vector3();
  const along = new T.Vector3();
  const normalA = new T.Vector3();
  const normalB = new T.Vector3();
  const sourcePoint = new T.Vector3();
  const ball = new T.Vector3();
  const polar = Array.from({length:tubeSides},(_,i)=>{
    const angle = i*2*Math.PI/tubeSides;
    return [Math.cos(angle),Math.sin(angle)];
  });
  let rest = true;
  let oldBallY = null;
  let shakeAge = Infinity;
  let throwAngle = turn;

  function deform(point,x,y,z,contact) {
    const free = T.MathUtils.clamp((-y-.016)/.390,0,1);
    const fade = free**1.6 * Math.exp(-5.7*shakeAge);
    const phase = Number.isFinite(shakeAge) ? 27*shakeAge-y*9 : 0;
    const sway = .021*fade*Math.sin(phase);
    const raise = .012*fade*Math.cos(phase*1.21);
    let r = Math.hypot(x,z) + .009*fade*Math.cos(phase);
    const angle = Math.atan2(z,x)+.072*fade*Math.sin(phase);
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const sx = sway*Math.cos(throwAngle);
    const sz = sway*Math.sin(throwAngle);
    if (contact && free>.07) {
      // Bend around the ball's circular section at this height. The knots and
      // every fibre midpoint use the same contact constraint.
      const dx = ball.x-sx, dz = ball.z-sz;
      const dy = y+raise-ball.y;
      const projected = dx*ca+dz*sa;
      const radial = ballRadius**2-dy**2-(dx*dx+dz*dz-projected*projected);
      // Leave a narrow margin for the round fibre and the curved spans
      // interpolated between contact samples.
      if (radial>0) r = Math.max(r, projected+Math.sqrt(radial)+.0175);
    }
    return point.set(r*ca+sx,y+raise,r*sa+sz);
  }

  function writeNet(contact) {
    for (let i=0; i<nodes.length; i++) {
      deform(points[i],...nodes[i],contact);
      const p = points[i];
      knots.setMatrixAt(i,knotMatrix.makeTranslation(p.x,p.y,p.z));
    }
    for (let n=0; n<segments.length; n++) {
      const [a,b,thread] = segments[n];
      const start = points[a], end = points[b];
      along.subVectors(end,start).normalize();
      normalA.set(along.z,0,-along.x).normalize();
      normalB.crossVectors(along,normalA).normalize();
      work.set(...nodes[a]).lerp(placed.set(...nodes[b]),.5);
      // Small outward bow follows the hanging cylindrical surface rather than
      // drawing every strand as a rigid straight wire.
      const curve = thread ? 1.015 : 1.034;
      deform(placed,work.x*curve,work.y+(thread?-.004:0),work.z*curve,contact);
      const strand = [start,placed,end];
      for (let j=0; j<3; j++) for (let side=0; side<tubeSides; side++) {
        const [k,l] = polar[side];
        const normalX = normalA.x*k+normalB.x*l;
        const normalY = normalA.y*k+normalB.y*l;
        const normalZ = normalA.z*k+normalB.z*l;
        const radius = thread ? .00255 : .0029;
        const offset = (n*verticesPerTube+j*tubeSides+side)*3;
        positions[offset] = strand[j].x+radius*normalX;
        positions[offset+1] = strand[j].y+radius*normalY;
        positions[offset+2] = strand[j].z+radius*normalZ;
        normals[offset] = normalX;
        normals[offset+1] = normalY;
        normals[offset+2] = normalZ;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
    knots.instanceMatrix.needsUpdate = true;
  }
  writeNet(false);

  function registerSection(part) {
    part.updateWorldMatrix(true,true);
    let replaced = false;
    part.traverse(mesh => {
      if (!mesh.isMesh || mesh.material?.name !== 'red') return;
      const original = mesh.geometry;
      const verts = original.getAttribute('position');
      const faces = original.getIndex();
      if (!verts || !faces) return;
      const kept = [];
      const onRim = new Uint8Array(verts.count);
      for (let i=0; i<verts.count; i++) {
        sourcePoint.fromBufferAttribute(verts,i).applyMatrix4(mesh.matrixWorld);
        const distance = Math.hypot(sourcePoint.x-courtX,sourcePoint.z-courtZ);
        onRim[i] = Math.abs(sourcePoint.y-height)<.0007 && distance>.190 && distance<.227;
      }
      for (let i=0; i<faces.count; i+=3) {
        const a=faces.getX(i), b=faces.getX(i+1), c=faces.getX(i+2);
        if (onRim[a] && onRim[b] && onRim[c]) continue;
        kept.push(a,b,c);
      }
      if (kept.length===faces.count) return;
      const replacement = original.clone();
      replacement.setIndex(kept);
      mesh.geometry = replacement;
      replaced = true;
    });
    if (replaced) root.visible = true;
    return replaced;
  }

  function update(dt, ballWorldPosition, visible) {
    shakeAge += Math.max(0,Math.min(.1,dt));
    if (!root.visible) return;
    let contact = false;
    if (visible && ballWorldPosition) {
      const x = ballWorldPosition.x ?? ballWorldPosition[0];
      const y = ballWorldPosition.y ?? ballWorldPosition[1];
      const z = ballWorldPosition.z ?? ballWorldPosition[2];
      ball.set(x-courtX,y-height,z-courtZ);
      const lateral = Math.hypot(ball.x,ball.z);
      const through = lateral <= ringRadius-tubeRadius-ballRadius+.003;
      if (through && oldBallY!==null && oldBallY>-.045 && ball.y<=-.045 && ball.y>-.45) {
        shakeAge = 0;
        throwAngle = lateral>.006 ? Math.atan2(ball.z,ball.x) : turn+.7;
      }
      contact = lateral<.145 && ball.y<-.035 && ball.y>-.53 && shakeAge<.48;
      oldBallY = ball.y;
    } else {
      oldBallY = null;
    }
    const moving = contact || shakeAge<1.15;
    if (moving) writeNet(contact);
    else if (!rest) {
      shakeAge = Infinity;
      writeNet(false);
    }
    rest = !moving;
  }

  return {update, registerSection};
}

export {createPracticeNet};
