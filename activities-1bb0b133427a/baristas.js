const file = new URL('./luckin-baristas.gz',import.meta.url);
const names = ['LuckinMachineOperator','LuckinPackingStaff'];

function phaseTrack(track,time) {
  let [first,from] = track[0];
  for (const [next,to] of track.slice(1)) {
    if (time<=next) {
      const x = Math.max(0,Math.min(1,(time-first)/(next-first)));
      const s = x*x*(3-2*x);
      return from.map((value,i)=>value+(to[i]-value)*s);
    }
    first=next;
    from=to;
  }
  return from;
}

function solid(T,color,roughness=.81) {
  return new T.MeshStandardMaterial({color,roughness});
}

function object(T,group,geometry,material,point) {
  const mesh = new T.Mesh(geometry,material);
  if (point) mesh.position.set(...point);
  mesh.castShadow=false;
  group.add(mesh);
  return mesh;
}

function capsuleLine(T,group,points,radius,material) {
  const chain = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return object(T,group,new T.TubeGeometry(chain,Math.max(6,points.length*3),radius,5),material);
}

function apron(T,record) {
  const garment = new T.Group();
  garment.name='NavyWorkApron';
  const cloth=solid(T,record.sex==='f'?0x24394d:0x26384e,.96);
  cloth.side=T.DoubleSide;
  const edge=solid(T,0x192737,.96);
  const seams=solid(T,0x3a4b60,.92);
  const contour = record.apron.slice(1).map(([h,z])=>[h,[z]]);
  function surface(y,x) {
    const front=phaseTrack(contour,y)[0];
    return front+.021-.062*(Math.abs(x)/.23)**1.6+.005*Math.cos(x*60+y*9);
  }
  const bottom=.70, top=record.sex==='f'?1.32:1.35;
  const height=top-bottom;
  function halfWidth(y){
    const k=(y-bottom)/height;
    return k<.49 ? .20-.017*(k/.49) : .183-.076*((k-.49)/.51);
  }
  const v=[], indices=[];
  for(let i=0;i<=17;i++){
    const y=bottom+height*i/17;
    const width=halfWidth(y);
    for(let j=0;j<=8;j++){
      const x=(j/4-1)*width;
      v.push(x,y,record.apronSurface[i][j]);
      if (i<17&&j<8) {
        const a=i*9+j;
        indices.push(a,a+1,a+9,a+1,a+10,a+9);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  object(T,garment,geo,cloth);
  for (const side of [-1,1]){
    const stitch=[],strap=[];
    for (let i=0;i<=8;i++) {
      const y=bottom+height*(i*2)/17;
      const x=(halfWidth(y)-.004)*side;
      stitch.push([x,y,record.apronSurface[2*i][side<0?0:8]+.003]);
    }
    capsuleLine(T,garment,stitch,.004,edge);
    const x=.096*side;
    strap.push([x,top-.027,surface(top-.027,x)+.006],
      [x*.79,top+.040,surface(top+.040,x*.79)+.004],
      [x*.646,top+.103,.09], [x*.59,top+.126,.035]);
    capsuleLine(T,garment,strap,.009,edge);
  }
  const pocketY=.935;
  const row=[-.095,-.045,0,.045,.095].map((x,i)=>[x,pocketY,record.apronSurface[6][i+2]+.007]);
  capsuleLine(T,garment,row,.003,seams);
  return garment;
}

function cup(T,base,open=false) {
  const group=new T.Group();
  group.name='WorkingCoffeeCup';
  group.userData.halfHeight=.0465;
  base.add(group);
  const cream=solid(T,0xf1eee6,.72);
  const blue=solid(T,0x315b86,.8);
  const dark=solid(T,0x202d39,.43);
  const lathe = (profile,material)=>object(T,group,new T.LatheGeometry(
    profile.map(([x,y])=>new T.Vector2(x,y)),24),material);
  lathe([[.001,-.046],[.0245,-.046],[.0325,.045],[.0315,.047],
    [.0299,.045],[.0223,-.040],[.001,-.040]],cream);
  lathe([[.0286,0],[.0314,.027]],blue);
  if (open) {
    const coffee=object(T,group,new T.CylinderGeometry(.0271,.0271,.0021,20),solid(T,0x852e15,.56));
    group.filling = level => { coffee.visible=level>0; coffee.position.y=-.018+.038*level; };
  } else {
    object(T,group,new T.CylinderGeometry(.0358,.0354,.006,18),dark,[0,.0435,0]);
    object(T,group,new T.CylinderGeometry(.029,.0313,.0048,18),dark,[0,.0476,0]);
  }
  return group;
}

function paperBag(T,parent) {
  const group=new T.Group();
  group.name='LuckinPaperCarryBag';
  parent.add(group);
  const paper=solid(T,0xc8ad83,.95);
  const fold=solid(T,0x916f47,.95);
  const ink=solid(T,0x283b55,.87);
  const make=(w,h,d,pos,mat=paper)=>object(T,group,new T.BoxGeometry(w,h,d),mat,pos);
  make(.167,.010,.113,[0,.006,0]);
  make(.166,.149,.003,[0,.079,.056]);
  make(.166,.149,.003,[0,.079,-.056]);
  make(.002,.149,.109,[.083,.079,0],fold);
  make(.002,.149,.109,[-.083,.079,0],fold);
  make(.110,.035,.001,[0,.104,.058],ink);
  const crests=[];
  for (const side of [-1,1]) {
    const flap=make(.166,.030,.003,[0,.151,side*.056]);
    flap.geometry.translate(0,.015,0);
    crests.push(flap);
    capsuleLine(T,group,[[-.039,.150,side*.053],[-.035,.189,side*.049],
      [0,.206,side*.046],[.035,.189,side*.049],[.039,.150,side*.053]],.0026,ink);
  }
  group.fold = amount => {
    crests[0].rotation.x=.93*amount;
    crests[1].rotation.x=-.93*amount;
  };
  return group;
}

async function decode(T,bytes,desc) {
  const array=(Type,part)=>{
    const [offset,size]=desc[part];
    return new Type(bytes.buffer,bytes.byteOffset+offset,size/Type.BYTES_PER_ELEMENT);
  };
  const ids=array(Uint16Array,'ids');
  const position=array(Int16Array,'positions');
  const normal=array(Int8Array,'normals');
  const stride=desc.count*3;
  for(let i=stride;i<position.length;i++){
    position[i]+=position[i-stride];
    normal[i]+=normal[i-stride];
  }
  const geometry=new T.BufferGeometry();
  const dynamic=()=>new T.BufferAttribute(new Float32Array(ids.length*3),3).setUsage(T.DynamicDrawUsage);
  const p=dynamic(),n=dynamic();
  geometry.setAttribute('position',p);
  geometry.setAttribute('normal',n);
  geometry.setAttribute('uv',new T.BufferAttribute(array(Float32Array,'uv'),2));
  geometry.setIndex(new T.BufferAttribute(array(Uint16Array,'tri'),1));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.88,.09),1.13);

  const bitmap=await createImageBitmap(new Blob([array(Uint8Array,'texture')],{type:'image/webp'}));
  const map=new T.Texture(bitmap);
  map.colorSpace=T.SRGBColorSpace;
  map.flipY=false;
  map.anisotropy=4;
  map.needsUpdate=true;
  const material=new T.MeshStandardMaterial({map,alphaTest:.47,side:T.DoubleSide,roughness:.88});
  const rig=new T.Group();
  rig.name=desc.node;
  rig.userData.rocketboxId=desc.name;
  rig.userData.station=[desc.station[0],desc.station[1]];
  object(T,rig,geometry,material).name='RocketboxCharacter';
  rig.add(apron(T,desc));
  function update(frame){
    const index=Math.floor(frame),mix=frame-index;
    const a=index*stride,b=((index+1)%desc.frames)*stride;
    for(let id=0,k=0;id<ids.length;id++){
      const real=ids[id]*3;
      for(let j=0;j<3;j++,k++){
        const u=a+real+j,v=b+real+j;
        p.array[k]=(position[u]+(position[v]-position[u])*mix)/1800;
        n.array[k]=(normal[u]+(normal[v]-normal[u])*mix)/125;
      }
    }
    p.needsUpdate=true;
    n.needsUpdate=true;
  }
  update(0);
  return {rig,update,bitmap};
}

/** The employees and their physical work props are requested together when the visitor approaches. */
export function createLuckinBaristas(T,scene,room) {
  if (!room) return {update(){},dispose(){},inspect(){return {status:'missing-room'};}};
  const local=new T.Group();
  local.name='LuckinBaristas';
  local.position.set(room.origin[0],0,-room.origin[1]);
  local.rotation.y=Math.atan2(room.axis[1],room.axis[0]);
  local.visible=false;
  scene.add(local);
  const controller=new AbortController();
  let disposed=false,pending=null,ready=null,status='waiting',elapsed=0;
  let failures=0,retryAt=0;
  const newGzip=async () => {
    const res=await fetch(file,{signal:controller.signal});
    if (!res.ok) throw Error('Luckin staff package '+res.status);
    const inflated=res.headers.get('content-encoding')==='gzip'
      ? res.body : res.body.pipeThrough(new DecompressionStream('gzip'));
    const unpacked=await new Response(inflated).arrayBuffer();
    const size=new DataView(unpacked).getUint32(0,true);
    const indexes=JSON.parse(new TextDecoder().decode(new Uint8Array(unpacked,4,size)));
    const bytes=new Uint8Array(unpacked,size+4);
    return [indexes,bytes];
  };
  function load(){
    status='loading';
    pending=newGzip().then(async ([info,bytes])=>{
      if (disposed) return;
      const outcomes=await Promise.allSettled(info.cast.map(rec=>decode(T,bytes,rec)));
      const actors=outcomes.filter(result=>result.status==='fulfilled').map(result=>result.value);
      const failed=outcomes.find(result=>result.status==='rejected');
      if (disposed||failed) {
        for(const actor of actors) {
          release(actor.rig);
          actor.bitmap.close();
        }
        if (failed) throw failed.reason;
        return;
      }
      for(let i=0;i<actors.length;i++){
        const actor=actors[i];
        const [u,d]=info.cast[i].station;
        actor.rig.position.set(u,room.floor,d);
        local.add(actor.rig);
      }
      const machineCup=cup(T,local,true);
      machineCup.name='LuckinEspressoWorkCup';
      const packingCup=cup(T,local);
      packingCup.name='LuckinPackingWorkCup';
      const bag=paperBag(T,local);
      const pourShape=new T.CylinderGeometry(.0019,.0011,1,7);
      const pourMaterial=solid(T,0x6e472e,.59);
      const pours=[.518,.558].map((u,index)=>{
        const stream=object(T,local,pourShape,pourMaterial,[u,1.449,-6.255]);
        stream.name='LuckinEspressoFlow'+(index+1);
        return stream;
      });
      ready={info,actors,machineCup,packingCup,bag,pours};
      status='ready';
      failures=0;
    }).catch(error=>{
      if (disposed) return;
      failures++;
      retryAt=performance.now()+Math.min(4000*3**(failures-1),60000);
      status='retry-wait';
      console.warn('瑞幸店员资源暂时无法载入',error);
    }).finally(()=>{
      pending=null;
    });
  }
  function release(object){
    object.traverse(item=>{
      item.geometry?.dispose();
      item.material?.map?.dispose();
      item.material?.dispose();
    });
  }
  let sampleAge=0;
  return {
    update(dt,eye){
      if (disposed||!eye) return;
      const near=Math.hypot(eye.x-local.position.x,eye.z-local.position.z)<17&&eye.y<6.8;
      if (near&&!ready&&!pending&&performance.now()>=retryAt) load();
      local.visible=near&&Boolean(ready);
      if (!local.visible) return;
      const delta=Math.min(.1,Math.max(0,dt||0));
      elapsed=(elapsed+delta)%ready.info.seconds;
      sampleAge+=delta;
      if(sampleAge>0&&sampleAge<1/32) return;
      sampleAge=0;
      const {info,actors,machineCup,packingCup,bag,pours}=ready;
      const packTime=(elapsed+4)%info.seconds;
      for (const actor of actors) actor.update(elapsed*info.fps);
      machineCup.position.set(...phaseTrack(info.cup,elapsed));
      packingCup.position.set(...phaseTrack(info.packerCup,packTime));
      const bagPose=phaseTrack(info.bag,packTime);
      bag.position.set(bagPose[0],bagPose[1],bagPose[2]);
      bag.fold(bagPose[3]);
      const level=Math.max(0,Math.min(1,(elapsed-4.10)/2.32));
      machineCup.filling(level);
      const surface=1.374-.018+.038*level;
      for (const pour of pours) {
        pour.visible=elapsed>4.10&&elapsed<6.42;
        pour.position.y=(1.449+surface)/2;
        pour.scale.y=1.449-surface;
      }
    },
    inspect(){
      return {status,time:elapsed,visible:local.visible,names,
        button:ready?.info.button,handle:ready?.info.handle};
    },
    dispose(){
      disposed=true;
      controller.abort();
      local.removeFromParent();
      release(local);
      if (ready) for(const actor of ready.actors) actor.bitmap.close();
    }
  };
}
