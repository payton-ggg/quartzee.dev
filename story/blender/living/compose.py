import bpy, bmesh, math, os, sys, json
import numpy as np
from mathutils import Vector, Matrix
P=json.loads(os.environ.get('P','{}'))
rx=P.get('rx',0); ry=P.get('ry',0); rz=P.get('rz',0); H=P.get('h',0.36); cx=P.get('x',-0.005); cy=P.get('y',-0.0); top=P.get('top',0.985)
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(p,name):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=p)
    ms=[o for o in bpy.data.objects if o not in before and o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active=ms[0]
    if len(ms)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active
    o.parent=None
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for e in [x for x in bpy.data.objects if x.type=='EMPTY']: bpy.data.objects.remove(e)
    o.name=name; return o
body=load('body_src.glb','body'); head=load('head_src.glb','head')
# head: centre, rotate, scale
v=np.array([x.co[:] for x in head.data.vertices]); c=(v.min(0)+v.max(0))/2
head.data.transform(Matrix.Translation(-Vector(c)))
head.data.transform(Matrix.Rotation(math.radians(rz),4,'Z')@Matrix.Rotation(math.radians(ry),4,'Y')@Matrix.Rotation(math.radians(rx),4,'X'))
v=np.array([x.co[:] for x in head.data.vertices]); s=H/(v[:,2].max()-v[:,2].min())
head.data.transform(Matrix.Scale(s,4))
v=np.array([x.co[:] for x in head.data.vertices])
head.data.transform(Matrix.Translation(Vector((cx-(v[:,0].max()+v[:,0].min())/2, cy-(v[:,1].max()+v[:,1].min())/2, top-v[:,2].max()))))
head.data.update()
cut=P.get('cut',0.70)
if P.get('carve',1):
    from mathutils.bvhtree import BVHTree
    bm=bmesh.new(); bm.from_mesh(head.data); hb=BVHTree.FromBMesh(bm); bm.free()
    bm=bmesh.new(); bm.from_mesh(body.data)
    kill=[]
    for v in bm.verts:
        p=v.co
        if p.z>cut and -0.24<p.x<0.24 and not (p.x<-0.2 and p.y<-0.12):
            kill.append(v); continue
        if p.z>0.55:
            loc,nrm,idx,d=hb.find_nearest(p)
            if loc is not None and d<0.03 and (p-loc).dot(nrm)<0: kill.append(v)
    bmesh.ops.delete(bm,geom=kill,context='VERTS')
    # close the cut so the neck sits on stone, not on a hole
    edges=[e for e in bm.edges if e.is_boundary]
    if edges:
        rim=set(v for e in edges for v in e.verts)
        r=bmesh.ops.holes_fill(bm,edges=edges,sides=0)
        cap=r['faces']
        r=bmesh.ops.poke(bm,faces=cap)
        peak=P.get('peak',0.08); nx,ny=P.get('nx',0.0),P.get('ny',0.0)
        for v in r['verts']:
            v.co.x=nx; v.co.y=ny; v.co.z=cut+peak
        capf=r['faces']
        ce=list({e for f in capf for e in f.edges})
        bmesh.ops.subdivide_edges(bm,edges=ce,cuts=3,use_grid_fill=True)
        capv=set()
        for f in bm.faces:
            pass
        inner=[v for v in bm.verts if v.co.z>cut-1e-4 and v not in rim and -0.25<v.co.x<0.25 and all(len(e.link_faces)==2 for e in v.link_edges) and abs(v.co.z-cut)<peak+0.01 and ((v.co.x-nx)**2+(v.co.y-ny)**2)**0.5<0.3]
        inner=[v for v in inner if v.co.z<=cut+peak+1e-4]
        for _ in range(20):
            bmesh.ops.smooth_vert(bm,verts=inner,factor=0.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bm.to_mesh(body.data); bm.free(); body.data.update()
if os.environ.get('SAVE'):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('composed.blend'))
if os.environ.get('RENDER','1')=='1':
    def mat(n,col):
        m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=col; b.inputs['Roughness'].default_value=0.5; return m
    body.data.materials.append(mat('b',(0.8,0.8,0.8,1))); head.data.materials.append(mat('h',(0.9,0.6,0.4,1)))
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.render.resolution_x=500; sc.render.resolution_y=500
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0.6
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=0.75
    L=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); sc.collection.objects.link(L); L.data.energy=3
    t=Vector((0,0,0.72))
    for i,d in enumerate([(0,-1,0),(-1,0,0),(1,0,0),(0,1,0)]):
        d=Vector(d); cam.location=t+d*3; cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); L.rotation_euler=(cam.rotation_euler.x-0.4,0,cam.rotation_euler.z+0.4)
        sc.render.filepath=os.path.abspath(f'cmp_{i}.png'); bpy.ops.render.render(write_still=True)
if os.environ.get('DUMP'):
    hv=np.array([x.co[:] for x in head.data.vertices]); np.save('headplaced.npy',hv)
