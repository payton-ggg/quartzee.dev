import os, json, bpy, bmesh
os.environ.setdefault('P', json.dumps({"rx":-90,"top":0.975,"peak":0.08,"ny":0.02}))
os.environ['RENDER']='0'
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'compose.py')).read())
def decimate(o, faces):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    n=len(o.data.polygons)
    m=o.modifiers.new('d','DECIMATE'); m.ratio=faces/n; m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='d')
    print('DEC',o.name,n,'->',len(o.data.polygons))
# the head scan comes in pieces split at its texture seams: weld them, or the decimator tears it
bm=bmesh.new(); bm.from_mesh(head.data)
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.0004)
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
bm.to_mesh(head.data); bm.free(); head.data.update()
print('HEAD welded', len(head.data.vertices))
decimate(body, int(os.environ.get('BODY','42000')))
decimate(head, int(os.environ.get('HEAD','22000')))
bpy.ops.object.select_all(action='DESELECT'); head.select_set(True); bpy.context.view_layer.objects.active=head
sm=head.modifiers.new('s','CORRECTIVE_SMOOTH') if False else head.modifiers.new('s','SMOOTH'); sm.factor=0.4; sm.iterations=int(os.environ.get('HSMOOTH','2'))
bpy.ops.object.modifier_apply(modifier='s')
for o in (body, head):
    o.data.materials.clear()
    for a in list(o.data.attributes):
        if a.name not in ('position',) and not a.name.startswith('.') and a.domain!='EDGE' and a.name not in ('sharp_face',):
            try: o.data.attributes.remove(a)
            except Exception: pass
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.shade_smooth()
body.name='Body'; head.name='Head'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.abspath('plato_living_raw.glb'), export_format='GLB', use_selection=True,
    export_texcoords=False, export_materials='NONE', export_yup=True, export_apply=True)
print('EXPORTED')
