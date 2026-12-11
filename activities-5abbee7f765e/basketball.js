// Three-player court activity. Court-local X points toward the existing east basket.
export function createTownBasketball(T,{scene,models,loadModel,weather=()=>({minutes:850,rain:0}),getEye=()=>null,
  setView=()=>{},onMadeShot=()=>{},onBallContact=()=>{},onError=console.warn}={}) {
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const mix=T.MathUtils.lerp, clamp=T.MathUtils.clamp, gravity=9.81, radius=.120;
  const floor=.16, l=Math.hypot(.982,.188), ux=.982/l, lift=.188/l;
  const root=new T.Group();root.name='校园篮球｜郑集实验小学';
  root.position.set(-82.7-lift*7.9,floor,-104.5+ux*7.9);
  root.rotation.y=-Math.atan2(lift,ux);scene.add(root);root.updateMatrixWorld(true);
  const hoop=vec(12.26,3.08-floor,0), tube=.009, hoopPipeRadius=.216;
  const ballWorld=vec(), venue=vec();root.localToWorld(venue.set(9,0,0));
  function world(local){return root.localToWorld(local.clone());}
  const ball=new T.Group();ball.name='校园篮球｜篮球';root.add(ball);
  const orange=new T.MeshStandardMaterial({color:0xd56a2b,roughness:.76});
  const seams=new T.MeshStandardMaterial({color:0x4d2516,roughness:.88});
  const surface=new T.Mesh(new T.SphereGeometry(radius,32,24),orange);ball.add(surface);
  for(let i=0;i<4;i++){
    const points=[];
    for(let j=0;j<=72;j++){
      const a=j*Math.PI*2/72;
      if(i===0)points.push(vec(radius*Math.cos(a),0,radius*Math.sin(a)));
      else if(i===1)points.push(vec(radius*Math.cos(a),radius*Math.sin(a),0));
      else {
        const b=(i===2?1:-1)*(.42*Math.sin(2*a)),c=Math.cos(b);
        points.push(vec(radius*c*Math.cos(a),radius*c*Math.sin(a),radius*Math.sin(b)));
      }
    }
    if(i===3)for(const p of points)p.applyAxisAngle(vec(0,1,0),Math.PI/2);
    ball.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.slice(0,-1),true),72,.00165,5,true),seams));
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=32;
  const ctx=shadowCanvas.getContext('2d'),shade=ctx.createRadialGradient(16,16,1,16,16,15.5);
  shade.addColorStop(0,'rgba(30,25,18,.72)');shade.addColorStop(.50,'rgba(30,25,18,.39)');shade.addColorStop(1,'rgba(30,25,18,0)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,32,32);
  const shadowMap=new T.CanvasTexture(shadowCanvas),shadowFace=new T.PlaneGeometry(1,1);
  const shadow=new T.Mesh(shadowFace,new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.32,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.003;root.add(shadow);
  const players=[], targets=[vec(5.6,0,-2.25),vec(8.1,0,2.47),vec(10.43,0,-1.95)];
  const roles=['蓝衣','粉衣','橙衣'];
  const sought=['pelvis','chest','head','lUpperArm','lForearm','lHand','rUpperArm','rForearm','rHand',
    'lThigh','lCalf','lFoot','rThigh','rCalf','rFoot','liBallLeftPalm','liBallRightPalm'];
  let loading=null, failure=null, retryAt=0, failedLoads=0, enabled=false, time=0, age=0, stage='ready', cycle=0;
  let ownership=0, velocity=vec(), flight=null, dribbles=0, recentBounces=0, missCounted=false, scored=false;
  let countdown=0, previousThrow='', grabbed=null;
  const totals={dribbles:0,groundBounces:0,passes:0,catches:0,attempts:0,made:0,missed:0,rebounds:0,rimHits:0,boardHits:0,bodyHits:0};
  const events=[];
  const record=(kind,n=-1)=>{events.push({kind,actor:n,time,cycle});if(events.length>54)events.shift();};
  function advance(next){stage=next;age=0;record(next);}
  function angleNear(a,b,speed){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*speed;}
  function facing(p){return vec(Math.sin(p.angle),0,Math.cos(p.angle));}
  function side(p){return vec(Math.cos(p.angle),0,-Math.sin(p.angle));}
  function bearing(a,b){return Math.atan2(b.x-a.x,b.z-a.z);}
  function fromPlayer(p,x,y,z){return p.pos.clone().addScaledVector(side(p),x).addScaledVector(facing(p),z).add(vec(0,y,0));}
  function contactPoint(p,right=true){return root.worldToLocal(p.socket[right?'r':'l'].getWorldPosition(vec()));}
  function configure(raw,index){
    const model=raw.scene||raw;
    const pivot=new T.Group();pivot.name='校园篮球｜'+roles[index];pivot.add(model);root.add(pivot);
    const nodes=Object.fromEntries(sought.map(n=>[n,model.getObjectByName(n)]));
    if(sought.some(n=>!nodes[n]))throw Error('篮球模型缺少骨架节点：'+sought.filter(n=>!nodes[n]).join(','));
    pivot.updateWorldMatrix(true,true);
    const names=sought.filter(n=>!n.startsWith('liBall'));
    const bind=Object.fromEntries(names.map(n=>[n,nodes[n].quaternion.clone()]));
    const pos=targets[index].clone();
    const person={index,pivot,nodes,bind,pos,goal:pos.clone(),angle:index===0?.93:index===1?-1.02:.7,
      socket:{l:nodes.liBallLeftPalm,r:nodes.liBallRightPalm},feet:{},arms:{},legs:{},stride:0,moved:0,
      travel:vec(),speed:0,crouch:0,jump:0,lastStep:-1,stepSide:index%2?'l':'r'};
    const q=pivot.getWorldQuaternion(new T.Quaternion()).invert();
    for(const key of ['l','r']){
      const [shoulder,elbow,hand]=[nodes[key+'UpperArm'],nodes[key+'Forearm'],nodes[key+'Hand']];
      const [hip,knee,ankle]=[nodes[key+'Thigh'],nodes[key+'Calf'],nodes[key+'Foot']];
      person.arms[key]=limb(shoulder,elbow,hand);
      person.legs[key]=limb(hip,knee,ankle);
      const original=root.worldToLocal(ankle.getWorldPosition(vec()));
      person.feet[key]={height:original.y,anchor:null,rest:q.clone().multiply(ankle.getWorldQuaternion(new T.Quaternion())),step:null};
    }
    person.contactShadow=new T.Mesh(shadowFace,new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.43,depthWrite:false}));
    person.contactShadow.rotation.x=-Math.PI/2;root.add(person.contactShadow);
    model.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.receiveShadow=true;}});
    return person;
  }
  function limb(a,b,c){
    const av=a.getWorldPosition(vec()),bv=b.getWorldPosition(vec()),cv=c.getWorldPosition(vec());
    return {a,b,c,lengthA:av.distanceTo(bv),lengthB:bv.distanceTo(cv)};
  }
  function setOrientation(node,quaternion){
    const parent=node.parent.getWorldQuaternion(new T.Quaternion()).invert();
    node.quaternion.copy(parent.multiply(quaternion));node.updateWorldMatrix(false,true);
  }
  function align(node,child,target){
    const a=node.getWorldPosition(vec());
    const current=child.getWorldPosition(vec()).sub(a).normalize(), goal=target.clone().sub(a).normalize();
    if(current.lengthSq()<.10||goal.lengthSq()<.10)return;
    const rot=new T.Quaternion().setFromUnitVectors(current,goal);
    setOrientation(node,rot.multiply(node.getWorldQuaternion(new T.Quaternion())));
  }
  function solve({a,b,c,lengthA,lengthB},target,pole){
    const start=a.getWorldPosition(vec()),line=target.clone().sub(start);
    const len=clamp(line.length(),Math.abs(lengthA-lengthB)+.012,lengthA+lengthB-.003);
    const unit=line.normalize(),normal=pole.clone().sub(start);normal.addScaledVector(unit,-normal.dot(unit));
    if(normal.lengthSq()<.0005)normal.set(0,1,0).addScaledVector(unit,-unit.y);
    normal.normalize();
    const run=(lengthA*lengthA-lengthB*lengthB+len*len)/(2*len);
    const bend=start.clone().addScaledVector(unit,run).addScaledVector(normal,Math.sqrt(Math.max(0,lengthA*lengthA-run*run)));
    align(a,b,bend);align(b,c,start.clone().addScaledVector(unit,len));
  }
  function goal(p,x,z){p.goal.set(x,0,z);}
  function move(p,dt){
    const aim=p.goal.clone().sub(p.pos);let d=aim.length();
    for(const q of players){
      if(q===p)continue;
      const toward=q.pos.clone().sub(p.pos),gap=toward.length();
      if(gap<.85&&gap>.001&&aim.dot(toward)>0)aim.addScaledVector(toward,-.87*aim.dot(toward)/(gap*gap));
    }
    d=aim.length();p.moved=Math.min(d,dt*(p.index===2?2.15:1.44));
    p.speed=p.moved/dt;p.travel.copy(aim).normalize();
    if(p.moved>.00001)p.pos.addScaledVector(p.travel,p.moved);
    const focus=p.follow?.look??(p.index===0&&(stage==='ready'||stage==='rise'||stage==='dribble')&&dribbles<2?p.pos.clone().add(vec(.86,0,.34)):
      ownership===p.index?(p.index===0?players[1].pos:p.index===1?hoop:players[0].pos):ball.position);
    const point=p.speed>.55?p.pos.clone().add(p.travel):focus;
    if(p.pos.distanceTo(point)>.42)p.angle=angleNear(p.angle,bearing(p.pos,point),Math.min(1,dt*7));
    p.stride+=p.moved;
  }
  function feet(p,dt){
    const walking=p.speed>.20&&p.jump<.01;
    const stop=p.pos.distanceTo(p.goal);
    const cadence=mix(.29,.172,clamp(p.speed/2.15,0,1));
    const swing=cadence*.88;
    const rest={};let active=null;
    for(const key of ['l','r']){
      const foot=p.feet[key];
      rest[key]=fromPlayer(p,key==='l'?.109:-.109,foot.height,key==='l'?.044:-.020);
      if(!foot.anchor)foot.anchor=rest[key].clone();
      if(foot.step){
        const step=foot.step;step.t+=dt;
        if(!walking&&p.jump<.01)step.to.lerp(rest[key],1-Math.exp(-dt*18));
        if(step.t>=step.duration){foot.anchor.copy(step.to);foot.step=null;}
        else active=key;
      }
    }
    if(!active&&p.jump<.01){
      if(walking&&time-p.lastStep>=cadence){
        const key=p.stepSide,foot=p.feet[key];
        const lead=Math.min(stop+.055,p.speed*(swing+.53*cadence));
        foot.step={from:foot.anchor.clone(),to:rest[key].clone().addScaledVector(p.travel,lead),t:0,duration:swing,lift:.062+p.speed*.019};
        p.lastStep=time;p.stepSide=key==='l'?'r':'l';
      }else if(!walking){
        const left=p.feet.l.anchor.distanceTo(rest.l),right=p.feet.r.anchor.distanceTo(rest.r);
        const key=left>right?'l':'r',foot=p.feet[key];
        if(Math.max(left,right)>.066){
          foot.step={from:foot.anchor.clone(),to:rest[key],t:0,duration:.15,lift:.034};
          p.stepSide=key==='l'?'r':'l';
        }
      }
    }
    for(const key of ['l','r']){
      const foot=p.feet[key],sign=key==='l'?1:-1;
      let dest=foot.anchor.clone();
      if(foot.step){const s=clamp(foot.step.t/foot.step.duration,0,1);dest=foot.step.from.clone().lerp(foot.step.to,s*s*(3-2*s));dest.y+=Math.sin(Math.PI*s)*foot.step.lift;}
      if(p.jump>0){dest.lerp(rest[key],T.MathUtils.smoothstep(p.jump,0,.104));dest.y=foot.height+p.jump;}
      solve(p.legs[key],world(dest),world(fromPlayer(p,sign*.125,.40,.75)));
      const facing=p.pivot.getWorldQuaternion(new T.Quaternion()).multiply(foot.rest);
      setOrientation(p.nodes[key+'Foot'],facing);
    }
  }
  function carry(p,height=.99,forward=.25,x=-.28){return fromPlayer(p,x,height,forward);}
  function receiving(p,source,height=.92){
    const to=source.clone().sub(p.pos).setY(0).normalize();
    return p.pos.clone().addScaledVector(to,.36).setY(height);
  }
  function palms(p,key,center,normal,clearance=radius*.90){
    normal.normalize();
    const hand=p.nodes[key+'Hand'],socket=p.socket[key];
    const wn=world(normal).sub(world(vec())).normalize();
    const width=hand.getWorldPosition(vec()).distanceTo(socket.getWorldPosition(vec()));
    const wrist=world(center).addScaledVector(wn,-(width+clearance));
    const sign=key==='l'?1:-1;
    solve(p.arms[key],wrist,world(fromPlayer(p,sign*.51,.61,-.22)));
    const actual=vec(0,0,1).applyQuaternion(socket.getWorldQuaternion(new T.Quaternion()));
    const rot=new T.Quaternion().setFromUnitVectors(actual,wn).multiply(hand.getWorldQuaternion(new T.Quaternion()));
    setOrientation(hand,rot);
  }
  function startFollow(p,kind,look){
    p.follow={kind,age:0,look:look.clone(),jump:p.jump,palms:{r:contactPoint(p,true),l:contactPoint(p,false)}};
  }
  function articulatedFollow(p,key){
    if(!p.follow)return false;
    const {kind,age,palms:release}=p.follow;
    const shooting=kind==='shot',right=key==='r';
    const end=shooting?(right?.79:.31):.245;
    if(age>=end)return false;
    const lift=shooting?right?1.54+p.jump*.30:1.22:1.03;
    const extended=fromPlayer(p,right?-.151:.18,lift,shooting?.39:.53);
    const neutral=fromPlayer(p,right?-.235:.235,.76,.099);
    const rise=T.MathUtils.smoothstep(age,0,shooting?.14:.085);
    const lower=T.MathUtils.smoothstep(age,shooting?right?.56:.055:.12,end);
    const target=release[key].clone().lerp(extended,rise).lerp(neutral,lower);
    const normal=facing(p).multiplyScalar(shooting&&right?.77:.92).add(vec(0,shooting&&right?-.63+lower*.82:.12,0));
    palms(p,key,target,normal,0);
    return true;
  }
  function pose(p,dt){
    for(const [name,q] of Object.entries(p.bind))p.nodes[name].quaternion.copy(q);
    p.pivot.position.copy(p.pos);p.pivot.position.y=p.jump-p.crouch-Math.min(.040,p.speed*.024);
    p.pivot.rotation.y=p.angle;p.pivot.updateWorldMatrix(true,true);
    // Shoulder and knee control uses the original articulated skin, rather than moving whole rigid dolls.
    const chest=p.nodes.chest;
    if(p.crouch>.03)chest.quaternion.multiply(new T.Quaternion().setFromAxisAngle(vec(1,0,0),Math.min(.23,p.crouch*.79)));
    chest.updateWorldMatrix(false,true);
    feet(p,dt);
    const handTarget=p.handTarget;
    for(const key of ['l','r']){
      if(articulatedFollow(p,key))continue;
      if(handTarget&&(key==='r'||p.twoHand)){
        const sn=key==='l'?1:-1;
        const normal=p.overBall?vec(0,-1,0):p.twoHand?side(p).multiplyScalar(-sn).add(vec(0,.37,0)):vec(0,.92,0).addScaledVector(facing(p),.37);
        palms(p,key,handTarget,normal);continue;
      }
      const sn=key==='l'?1:-1;
      const sway=Math.sin(p.stride*9.4+(key==='l'?0:Math.PI))*Math.min(.21,p.moved*7);
      solve(p.arms[key],world(fromPlayer(p,sn*.235,.73-p.crouch*.48,.08+sway)),world(fromPlayer(p,sn*.52,.65,-.06)));
    }
  }
  function trajectory(target,sec){
    velocity.copy(target).sub(ball.position).divideScalar(sec);velocity.y+=.5*gravity*sec;
  }
  function launchDribble(){
    const a=players[0];ownership=-1;previousThrow='bounce';
    const timeToFloor=(-1.93+Math.sqrt(1.93**2+2*gravity*Math.max(.2,ball.position.y-radius)))/gravity;
    const up=(1.93+gravity*timeToFloor)*.81/gravity*.88;
    countdown=timeToFloor+up;velocity.set(.57/countdown,-1.93,.21/countdown);
    goal(a,a.pos.x+.57,a.pos.z+.21);
    recentBounces=0;advance('dribble');
  }
  function launchPass(from,to,next){
    const receiver=players[to];const destination=receiving(receiver,players[from].pos,.93);
    const time=clamp(ball.position.distanceTo(destination)/7.15,.54,.91);
    trajectory(destination,time);flight={time,from,to,destination,next};
    startFollow(players[from],'pass',receiver.pos);
    ownership=-1;previousThrow='pass';totals.passes++;record('pass-release',from);advance('pass');
  }
  function shoot(){
    const variations=[{x:0,z:0,t:1.14},{x:.07,z:.248,t:1.05},{x:-.024,z:-.018,t:1.18},{x:.04,z:-.254,t:1.08}];
    const v=variations[cycle%variations.length];
    trajectory(hoop.clone().add(vec(v.x,0,v.z)),v.t);
    startFollow(players[1],'shot',hoop);
    scored=false;missCounted=false;ownership=-1;previousThrow='shot';totals.attempts++;
    countdown=v.t;record('shot-release',1);advance('shot');
  }
  function physical(dt){
    if(ownership>=0)return;
    let substeps=Math.max(1,Math.ceil(dt*210));const h=dt/substeps;
    while(substeps--){
      const old=ball.position.clone();
      ball.position.addScaledVector(velocity,h);ball.position.y-=gravity*h*h*.5;velocity.y-=gravity*h;
      if(previousThrow==='shot'||stage==='loose'){
        const normal=vec(ball.position.x-hoop.x,0,ball.position.z-hoop.z),d=normal.length();
        if(d>.001&&Math.abs(ball.position.y-hoop.y)<radius+tube){
          normal.multiplyScalar(1/d);
          const pipe=hoop.clone().addScaledVector(normal,hoopPipeRadius),surface=ball.position.clone().sub(pipe);
          const distance=surface.length();
          if(distance<radius+tube&&distance>.00001){
            surface.multiplyScalar(1/distance);
            ball.position.copy(pipe).addScaledVector(surface,radius+tube+.001);
            const towards=velocity.dot(surface);
            if(towards<0){velocity.addScaledVector(surface,-1.63*towards);velocity.multiplyScalar(.90);totals.rimHits++;record('rim');onBallContact('rim',world(pipe));}
          }
        }
        const front=12.52-.036-radius;
        if(old.x<front&&ball.position.x>=front&&Math.abs(ball.position.z)<.72+radius&&ball.position.y>2.80-radius&&ball.position.y<3.60+radius){
          ball.position.x=front-.002;velocity.x=-Math.abs(velocity.x)*.70;velocity.y*=.83;totals.boardHits++;record('board');onBallContact('board',world(ball.position.clone().add(vec(radius,0,0))));
        }
        if(!scored&&stage==='shot'&&old.y>=hoop.y&&ball.position.y<hoop.y&&velocity.y<0){
          const t=(old.y-hoop.y)/Math.max(.000001,old.y-ball.position.y);
          const at=old.clone().lerp(ball.position,t);
          if(Math.hypot(at.x-hoop.x,at.z-hoop.z)<.082){
            scored=true;totals.made++;record('made',1);
            velocity.x*=.18;velocity.z*=.26;velocity.y*=.85;
            onMadeShot({world:world(at).toArray(),visible:root.visible,cycle,score:totals.made});
          }
        }
      }
      if(ball.position.y<radius){
        ball.position.y=radius;
        if(velocity.y<-.22){
          if(velocity.y<-1.0){totals.groundBounces++;recentBounces++;record('floor');onBallContact('floor',world(ball.position.clone().setY(0)));}
          velocity.y*=stage==='dribble'?-.81:-.57;
          velocity.x*=.89;velocity.z*=.89;
        }else velocity.y=0;
      }
      if(ball.position.y<radius+.065&&stage==='loose'){
        velocity.x*=Math.exp(-2.6*h);velocity.z*=Math.exp(-2.6*h);
      }
      if(stage==='loose'||stage==='shot'||stage==='pass')for(const p of players){
        if(stage==='pass'&&(p.index===flight.to||p.index===flight.from))continue;
        const dx=ball.position.x-p.pos.x,dz=ball.position.z-p.pos.z;
        const d=Math.hypot(dx,dz),boundary=.225+radius;
        if(d>=boundary||d<.001||ball.position.y>1.46+p.jump)continue;
        const vx=dx/d,vz=dz/d,dot=vx*velocity.x+vz*velocity.z;
        ball.position.x=p.pos.x+vx*boundary;ball.position.z=p.pos.z+vz*boundary;
        if(dot<0){velocity.x-=1.29*dot*vx;velocity.z-=1.29*dot*vz;totals.bodyHits++;}
      }
      if(ball.position.x>13.05&&stage==='loose'){ball.position.x=13.05;velocity.x=-Math.abs(velocity.x)*.45;}
      if(Math.abs(ball.position.z)>5.65&&stage==='loose'){ball.position.z=Math.sign(ball.position.z)*5.65;velocity.z=-velocity.z*.47;}
    }
  }
  function ballContact(p,maxDistance=.16){
    const a=contactPoint(p,true),b=p.twoHand?contactPoint(p,false):null;
    const best=Math.min(a.distanceTo(ball.position),b?b.distanceTo(ball.position):Infinity);
    return best<=maxDistance;
  }
  function tick(dt){
    const [a,b,c]=players;time+=dt;age+=dt;
    physical(dt);
    for(const p of players){
      p.handTarget=null;p.twoHand=false;p.overBall=false;p.crouch*=Math.exp(-dt*7);p.jump*=Math.exp(-dt*12);
      if(!p.follow)continue;
      const f=p.follow;f.age+=dt;
      if(f.kind==='shot'){
        p.jump=Math.max(0,f.jump+.12*f.age-.5*gravity*f.age**2);
        const t=clamp((f.age-.185)/.26,0,1);
        p.crouch=.077*Math.sin(Math.PI*t);
      }
      if(f.age>(f.kind==='shot'?.79:.245))p.follow=null;
    }
    let hold=null, catchActor=null, launch=null;
    if(stage==='ready'||stage==='reset'){
      hold=carry(a,.99,.25,-.28);
      if(stage==='reset'){
        for(let i=0;i<players.length;i++)goal(players[i],targets[i].x,targets[i].z);
        if(age>.65&&players.every((p,i)=>p.pos.distanceTo(targets[i])<.22)){cycle++;dribbles=0;advance('ready');}
      }else if(age>.62+cycle%3*.12)launch=launchDribble;
    }else if(stage==='dribble'){
      goal(b,8.00+(cycle%3)*.11,2.21);goal(c,10.64,-1.88);
      a.crouch=(age>countdown+.15?.20:.087)+Math.sin(clamp(age/countdown,0,1)*Math.PI)*.05;
      if(ball.position.y>.34||age<countdown*.20||age>countdown){a.handTarget=ball.position.clone();a.overBall=true;}
      if(age>=countdown-.032){a.handTarget=ball.position.clone();a.overBall=true;catchActor=a;}
    }else if(stage==='rise'){
      const t=clamp(age/.25,0,1);hold=carry(a,mix(ball.position.y,.99,t),.25,-.28);
      if(age>.25)launch=dribbles<2?launchDribble:()=>launchPass(0,1,'aim');
    }else if(stage==='pass'){
      const p=players[flight.to];
      if(ball.position.distanceTo(p.pos)<2.8){
        p.handTarget=age>flight.time*.61?ball.position.clone():flight.destination;
        p.twoHand=true;p.crouch=.06;
      }
      if(age>=flight.time-.025){p.handTarget=ball.position.clone();p.twoHand=true;catchActor=p;}
    }else if(stage==='aim'){
      const t=clamp(age/.71,0,1),smooth=t*t*(3-2*t);
      hold=carry(b,.96+smooth*.59,.35-.10*smooth,0);
      b.crouch=Math.sin(Math.PI*t)*.11;b.jump=.145*clamp((t-.57)/.43,0,1);
      goal(c,11.33,-1.0);
      if(age>=.71)launch=shoot;
    }else if(stage==='shot'||stage==='loose'){
      const nearest=ball.position.clone().addScaledVector(velocity,.20);nearest.x=clamp(nearest.x,9.8,12.96);
      nearest.z=clamp(nearest.z,-5.37,5.37);
      const before=c.pos.clone().sub(nearest).setY(0);
      if(before.length()<.05)before.set(-.9,0,0);
      before.normalize();goal(c,nearest.x+before.x*.49,nearest.z+before.z*.49);
      c.handTarget=fromPlayer(c,0,1.07,.34);c.twoHand=true;c.crouch=.059;
      if(stage==='shot'&&(age>countdown+.12||ball.position.y<hoop.y-.43&&age>.6)){
        if(!scored&&!missCounted){totals.missed++;missCounted=true;record('missed',1);}
        advance('loose');
      }
      if(stage==='loose'&&ball.position.y<1.07){
        const d=Math.hypot(ball.position.x-c.pos.x,ball.position.z-c.pos.z);
        c.crouch=clamp((.91-ball.position.y)*.37,0,.31);
        if(d<1.03){c.handTarget=ball.position.clone();c.twoHand=ball.position.y>.32;}
      if(d<.69&&ball.position.y<1.01)catchActor=c;
      }
    }else if(stage==='rebound-held'){
      const t=clamp(age/.56,0,1);const destination=receiving(c,a.pos,mix(ball.position.y,.93,t));
      hold=destination;c.crouch=Math.max(0,.13*(1-t));
      if(age>.62)launch=()=>launchPass(2,0,'reset');
    }
    if(hold&&ownership>=0){
      if(grabbed){
        const blend=clamp(age/.32,0,1);
        hold=grabbed.clone().lerp(hold,blend*blend*(3-2*blend));
        if(blend===1)grabbed=null;
      }
      players[ownership].handTarget=hold;players[ownership].twoHand=stage!=='rise'&&stage!=='ready';
    }
    for(const p of players){move(p,dt);pose(p,dt);}
    if(hold&&ownership>=0){
      const p=players[ownership],hand=contactPoint(p,true),direction=hold.clone().sub(hand).normalize();
      ball.position.copy(hand).addScaledVector(direction,radius*.93);
    }
    if(catchActor&&(stage!=='dribble'||recentBounces>0)&&ballContact(catchActor,stage==='loose'?.183:.180)){
      ownership=catchActor.index;velocity.set(0,0,0);grabbed=ball.position.clone();
      if(stage==='dribble'){dribbles++;totals.dribbles++;record('dribble-catch',0);advance('rise');}
      else if(stage==='pass'){totals.catches++;record('pass-catch',catchActor.index);advance(flight.next);}
      else if(stage==='loose'){totals.rebounds++;record('rebound',2);advance('rebound-held');}
    }
    // Actively keep a low dribble recoverable even if its hand target missed on the first upswing.
    if(stage==='dribble'&&age>countdown+.04&&ownership<0){
      goal(a,ball.position.x-.37,ball.position.z+.34);
      if(ball.position.y<.47)a.crouch=.21;
    }
    if(stage==='pass'&&age>flight.time+.04&&ownership<0){
      const p=players[flight.to],v=ball.position.clone().sub(p.pos).setY(0).normalize();
      goal(p,ball.position.x-v.x*.43,ball.position.z-v.z*.43);
    }
    if(launch)launch();
    const spin=ownership<0?Math.hypot(velocity.x,velocity.z)*dt/radius:dt*1.7;
    ball.rotation.x+=spin*.78;ball.rotation.z-=spin*.29;
  }
  function reset(){
    if(players.length!==3)return;
    stage='ready';age=0;ownership=0;velocity.set(0,0,0);cycle=dribbles=0;time=0;events.length=0;previousThrow='';grabbed=null;
    for(const k of Object.keys(totals))totals[k]=0;
    for(const [i,p] of players.entries()){
      p.pos.copy(targets[i]);p.goal.copy(p.pos);p.stride=0;p.lastStep=-1;p.crouch=0;p.jump=0;p.follow=null;
      for(const foot of Object.values(p.feet)){foot.anchor=null;foot.step=null;}
    }
    ball.position.copy(carry(players[0]));tick(.001);
  }
  function prime(force=false){
    if(enabled||loading||(!force&&performance.now()<retryAt))return loading;
    loading=Promise.all((models||[]).map(url=>Promise.resolve().then(()=>typeof url==='string'?loadModel(url):url))).then(arr=>{
      if(arr.length!==3)throw Error('篮球场需要三套独立蒙皮模型');
      for(let i=0;i<3;i++)players.push(configure(arr[i],i));
      reset();enabled=true;failure=null;failedLoads=0;
    }).catch(e=>{
      enabled=false;root.visible=false;failure=String(e);players.length=0;
      for(const node of [...root.children])if(node!==ball&&node!==shadow)root.remove(node);
      retryAt=performance.now()+Math.min(16000,850*2**failedLoads++);
      onError(e);
    }).finally(()=>{loading=null;});
    return loading;
  }
  function update(dt){
    const camera=getEye(), x=camera?.x??camera?.[0],z=camera?.z??camera?.[2];
    const near=!Number.isFinite(x)||Math.hypot(x-venue.x,z-venue.z)<82;
    const w=weather()||{}, minutes=((Number(w.minutes??860)%1440)+1440)%1440;
    const open=minutes>=420&&minutes<=1078;
    if(near&&open&&!enabled)prime();
    root.visible=near&&open&&enabled&&!failure;ball.visible=root.visible;
    if(!root.visible)return;
    const rate=1-.19*clamp((Number(w.rain)||0)-.52,0,.48)/.48;
    dt=clamp(dt,0,.12)*rate;
    for(let t=dt;t>1e-6;){const step=Math.min(t,1/48);tick(step);t-=step;}
    shadow.position.x=ball.position.x;shadow.position.z=ball.position.z;
    shadow.scale.setScalar(.35+ball.position.y*.066);shadow.material.opacity=.46/(1+ball.position.y*.76);
    for(const p of players){
      p.contactShadow.position.set(p.pos.x,.0033,p.pos.z);
      p.contactShadow.rotation.z=p.angle;
      p.contactShadow.scale.set(.62+p.jump*.18,.73,1);
      p.contactShadow.material.opacity=.49-p.jump*.88;
    }
    ballWorld.copy(ball.position);root.localToWorld(ballWorld);
  }
  function startView(){
    const eye=world(vec(3.73,1.69,4.91)),aim=world(vec(8.55,1.44,.31));
    setView(eye.toArray(),aim.toArray());return prime(true);
  }
  function snapshot(){
    return {ready:enabled&&!failure,visible:root.visible,error:failure,time,stage,age,cycle,...totals,order:events.slice(),
      ball:{world:world(ball.position).toArray(),visible:root.visible,owner:ownership,mode:ownership>=0?'held':previousThrow},
      hoop:world(hoop).toArray(),roster:players.map(p=>({name:p.pivot.name,world:world(p.pivot.position).toArray(),
        leftPalm:p.socket.l.getWorldPosition(vec()).toArray(),rightPalm:p.socket.r.getWorldPosition(vec()).toArray(),
        pelvis:p.nodes.pelvis.getWorldPosition(vec()).toArray(),leftAnkle:p.nodes.lFoot.getWorldPosition(vec()).toArray(),
        rightAnkle:p.nodes.rFoot.getWorldPosition(vec()).toArray(),speed:p.speed}))};
  }
  root.visible=false;
  return {update,reset,startView,snapshot,get ballPosition(){return root.visible?ballWorld:null;}};
}
