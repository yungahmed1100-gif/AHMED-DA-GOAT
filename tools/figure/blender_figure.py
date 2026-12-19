import bpy, struct, numpy as np, math, sys
SP,P=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
b=open(P+'/public/figure/figure.bin','rb').read(); nv,ni,W,H=struct.unpack('<4I',b[:16])
pos=np.frombuffer(b,'<i2',nv*4,16).reshape(-1,4).astype(float); tri=np.frombuffer(b,'<u2',ni,16+nv*8).reshape(-1,3)
m=np.load('mask.npy'); T=np.load('thick.npy'); x=pos[:,0].astype(int); y=pos[:,1].astype(int); z=pos[:,2]/8
inside=m[y,x]; tri=tri[inside[tri].all(1)]; used=np.unique(tri); mp=-np.ones(nv,int); mp[used]=np.arange(len(used)); tri=mp[tri]; x,y,z=x[used],y[used],z[used]; n=len(used)
e=np.sort(np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); bd=u[c==1]
isb=np.zeros(n,bool); isb[bd.ravel()]=True
# the back starts from a smoothed, capped front depth so it closes behind the body
from collections import defaultdict
rim=np.where(isb)[0]; rz=np.zeros(n)
for s in range(0,n,4000):
    dd=(x[s:s+4000,None]-x[rim])**2+(y[s:s+4000,None]-y[rim])**2; w=1/(dd+60.)**1.5; rz[s:s+4000]=(w*z[rim]).sum(1)/w.sum(1)
zb=np.where(isb,z,np.minimum(rz-T[y,x],z-6)); S=1/876*1.0
V=np.r_[np.c_[(x-W/2)*S,-z*S,(H-y)*S],np.c_[(x-W/2)*S,-zb*S,(H-y)*S]]
F=np.r_[tri[:,[0,1,2]],tri[:,[0,2,1]]+n]; side=[]
me=bpy.data.meshes.new('Ahmed'); me.from_pydata(V.tolist(),[],F.tolist()); me.update()
uv=me.uv_layers.new(name='UVMap'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); X=np.r_[x,x]; Y=np.r_[y,y]
uv.data.foreach_set('uv',np.c_[(X[li]+.5)/W,1-(Y[li]+.5)/H].astype('f4').ravel())
def mat(name,img,rough):
    k=bpy.data.materials.new(name); k.use_nodes=True; nt=k.node_tree; p=next(q for q in nt.nodes if q.type=='BSDF_PRINCIPLED'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); t.image.pack(); nt.links.new(t.outputs['Color'],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough; return k
me.materials.append(mat('Front',SP+'/me/front.png',.62)); me.materials.append(mat('Back',SP+'/me/back.png',.8))
me.polygons.foreach_set('material_index',np.r_[np.zeros(len(tri),int),np.ones(len(tri),int)]); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool))
o=bpy.data.objects.new('Ahmed',me); bpy.context.collection.objects.link(o)
import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
OUT=P+'/assets-source/me/figure'; bpy.ops.export_scene.gltf(filepath=OUT+'/ahmed.glb',use_selection=True,export_image_format='JPEG'); 
sc=bpy.context.scene; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.02,.03,.05,1) if 'Background' in w.node_tree.nodes else None
def area(loc,col,pw,sz):
    l=bpy.data.lights.new('l','AREA'); l.color=col; l.energy=pw; l.shape='RECTANGLE'; l.size=sz; l.size_y=.06; q=bpy.data.objects.new('l',l); q.location=loc; bpy.context.collection.objects.link(q); import mathutils; q.rotation_euler=(mathutils.Vector((0,0,.6))-q.location).to_track_quat('-Z','Y').to_euler()
area((-1,-1.3,1.5),(.45,.79,1),38,1.4); area((1.3,-.5,.8),(1,.06,.09),40,1.2); area((0,-2,.9),(1,1,1),14,1)
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); cam.data.lens=85; bpy.context.collection.objects.link(cam); sc.camera=cam
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.render.resolution_x=420; sc.render.resolution_y=520
import mathutils
for i,a in enumerate((-40,-18,0,18,40,180)):
    r=math.radians(a); cam.location=(3*math.sin(r),-3*math.cos(r),.62); cam.rotation_euler=(mathutils.Vector((0,0,.5))-cam.location).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=f'{SP}/me/r{i}.png'; bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/ahmed.blend',compress=True); print('OK faces',len(F))
