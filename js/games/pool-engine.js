// Table units per second. Rails are capsules with circular pocket jaws.
export const R=9.5
export const pockets=[[19,19],[341,19],[14,320],[346,320],[19,621],[341,621]]
export const rails=[[14,42,14,299],[14,341,14,598],[346,42,346,299],[346,341,346,598],[42,14,318,14],[42,626,318,626]]
const jaws=rails.flatMap(([x,y,u,v])=>[[x,y],[u,v]])
export const unit=(x,y)=>{const d=Math.hypot(x,y)||1;return [x/d,y/d]}
export function ball(n,x,y){
 return {n,x,y,vx:0,vy:0,rx:0,ry:0,z:0,off:false,m:[1,0,0,0,1,0,0,0,1]}
}
export function rack(){
 const a=[ball(0,180,477)],nums=[1,9,2,10,8,3,4,11,5,12,13,6,14,15,7]
 for(let i=0;i<5;i++)for(let j=0;j<=i;j++)a.push(ball(nums.shift(),180+(j-i/2)*19.12,171-i*16.56))
 return a
}
// Orthogonal spin axes expressed as surface speeds. Rodrigues rotation on matrix columns.
function rotate(b,dt){
 const x=-b.ry,y=b.rx,z=b.z,n=Math.hypot(x,y,z)
 if(n<.01)return
 const a=n*dt/R,c=Math.cos(a),s=Math.sin(a)/n,k=(1-c)/(n*n),m=b.m
 for(let i=0;i<9;i+=3){
  const u=m[i],v=m[i+1],w=m[i+2],dot=(u*x+v*y+w*z)*k
  m[i]=u*c+s*(y*w-z*v)+dot*x
  m[i+1]=v*c+s*(z*u-x*w)+dot*y
  m[i+2]=w*c+s*(x*v-y*u)+dot*z
 }
}
export function reflect(vx,vy,nx,ny,z=0){
 const vn=vx*nx+vy*ny,vt=vy*nx-vx*ny
 const grip=Math.min(.3*Math.abs(vn),Math.abs(vt-z)*.2)*Math.sign(z-vt)
 return [vx-1.82*vn*nx-grip*ny,vy-1.82*vn*ny+grip*nx,z-grip*2.5]
}
export function cast(x,y,dx,dy,balls,skip,range=1200){
 const h={t:range,kind:'end'}
 function accept(t,nx,ny,kind,b){
  if(t>=-.000001&&t<h.t)Object.assign(h,{t:Math.max(0,t),nx,ny,kind,b})
 }
 function circle(u,v,r,kind,b){
  const a=u-x,c=v-y,d=a*dx+c*dy,f=r*r-(a*dy-c*dx)**2
  if(d<=0||f<0)return
  const t=Math.max(0,d-Math.sqrt(f))
  accept(t,...unit(t*dx-a,t*dy-c),kind,b)
 }
 for(const b of balls)if(!b.off&&b!==skip)circle(b.x,b.y,R*2,'ball',b)
 for(const [u,v] of jaws)circle(u,v,R+6,'rail')
 for(const [i,[u,v]] of pockets.entries())circle(u,v,15,'pocket',i)
 for(const [u,v,a,b] of rails){
  const vertical=u===a,n=vertical?(u<180?1:-1):(v<320?1:-1)
  const vel=vertical?dx:dy
  if(vel*n>=0)continue
  const t=((vertical?u-x:v-y)+n*(R+6))/vel
  const q=vertical?y+t*dy:x+t*dx
  if(q>=(vertical?v:u)&&q<=(vertical?b:a))accept(t,vertical?n:0,vertical?0:n,'rail')
 }
 h.x=x+h.t*dx;h.y=y+h.t*dy;return h
}
function cloth(b,dt){
 const sx=b.vx-b.rx,sy=b.vy-b.ry,slip=Math.hypot(sx,sy)
 // I = 2mr²/5, so a friction impulse reduces slip by 7/2 times its linear delta.
 if(slip>.01){
  const k=Math.min(1/3.5,570*dt/slip)
  b.vx-=sx*k;b.vy-=sy*k;b.rx+=sx*k*2.5;b.ry+=sy*k*2.5
 }else{
  const v=Math.hypot(b.vx,b.vy),f=v<4?0:Math.max(0,1-(74+.06*v)*dt/v)
  b.rx=b.vx*=f;b.ry=b.vy*=f
 }
 b.z*=Math.exp(-1.1*dt)
}
export function separate(a,b){
 let nx=b.x-a.x,ny=b.y-a.y
 if(Math.abs(nx)>2*R||Math.abs(ny)>2*R)return 0
 const d=Math.hypot(nx,ny)
 if(d>=2*R)return 0
 if(!d){nx=1;ny=0}else{nx/=d;ny/=d}
 const shift=(2*R-d+.00001)/2
 a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift
 const j=Math.max(0,((a.vx-b.vx)*nx+(a.vy-b.vy)*ny)*.97)
 a.vx-=j*nx;a.vy-=j*ny;b.vx+=j*nx;b.vy+=j*ny
 return j
}
export function step(balls,shot,dt=1/60){
 const h=Math.min(dt,1/30)/16
 for(let sub=0;sub<16;sub++){
  for(const b of balls){
   if(b.off){
    if(b.drop>0){
     b.drop=Math.max(0,b.drop-h*4.8)
     const [x,y]=pockets[b.pocket]
     b.x+=(x-b.x)*h*13;b.y+=(y-b.y)*h*13
    }
    continue
   }
   if(!b.vx&&!b.vy&&!b.rx&&!b.ry)continue
   b.x+=b.vx*h;b.y+=b.vy*h;cloth(b,h);rotate(b,h)
   if(b.x>46&&b.x<314&&b.y>46&&b.y<594)continue
   const p=pockets.findIndex(([x,y])=>(b.x-x)**2+(b.y-y)**2<225)
   if(p>=0){b.off=true;b.pocket=p;b.drop=1;shot.sunk.push(b.n);continue}
   for(const [x,y,u,v] of rails){
    const dx=b.x-Math.max(x,Math.min(b.x,u)),dy=b.y-Math.max(y,Math.min(b.y,v))
    const d=Math.hypot(dx,dy)
    if(d>=R+6||!d)continue
    const nx=dx/d,ny=dy/d
    b.x+=nx*(R+6-d);b.y+=ny*(R+6-d)
    if(nx*b.vx+ny*b.vy>=0)continue
    ;[b.vx,b.vy,b.z]=reflect(b.vx,b.vy,nx,ny,b.z)
    if(shot.first)shot.rail=true
   }
  }
  for(let i=0;i<balls.length-1;i++){
   const a=balls[i];if(a.off)continue
   for(let j=i+1;j<balls.length;j++){
    const b=balls[j];if(b.off)continue
    const impulse=separate(a,b)
    if(impulse>0&&i===0&&!shot.first)shot.first=b.n
    if(impulse>80)shot.hit=true
   }
  }
 }
 return balls.some(b=>b.off?b.drop>0:Math.abs(b.vx)+Math.abs(b.vy)+Math.abs(b.rx)+Math.abs(b.ry)>.02)
}
export function computer(balls,targets,level){
 const c=balls[0],paths=[]
 for(const b of targets)for(const [p,[x,y]] of pockets.entries()){
  const goals=[[x,y]]
  if(level>0)goals.push([59-x,y],[661-x,y],[x,59-y],[x,1221-y])
  for(const [i,[u,v]] of goals.entries()){
   const [a,d]=unit(u-b.x,v-b.y),gx=b.x-2*R*a,gy=b.y-2*R*d
   const [dx,dy]=unit(gx-c.x,gy-c.y),cos=a*dx+d*dy
   if(cos<.26||cast(c.x,c.y,dx,dy,balls,c).b!==b)continue
   let h=cast(b.x,b.y,a,d,balls,b),len=h.t
   if(i){
    if(h.kind!=='rail')continue
    const [ex,ey]=reflect(a,d,h.nx,h.ny)
    h=cast(h.x,h.y,...unit(ex,ey),balls,b);len+=h.t
   }
   if(h.kind!=='pocket'||h.b!==p)continue
   const dist=Math.hypot(gx-c.x,gy-c.y)
   paths.push({p,angle:Math.atan2(dy,dx),value:(dist+len)/cos+(i?140:0),speed:Math.min(1180,330+Math.sqrt(190*(dist+len/(cos*cos))))})
  }
 }
 const target=targets.find(b=>cast(c.x,c.y,...unit(b.x-c.x,b.y-c.y),balls,c).b===b)||targets[0]
 const pick=paths.sort((a,b)=>a.value-b.value)[0]||{p:0,angle:Math.atan2(target.y-c.y,target.x-c.x),speed:690}
 pick.angle+=(Math.random()-.5)*[.095,.036,.009][level]
 return pick
}
