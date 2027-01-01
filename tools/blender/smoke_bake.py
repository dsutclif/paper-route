"""Bake smoke test: a two-box room through lib.py; logs bake time. blender -b -P tools/blender/smoke_bake.py"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
import lib

lib.reset()
room = lib.box('room', (4, 6, 2.8), (0, 0, 1.4), tile=2.0, inward=True)
lib.assign(room, lib.ph_material('plastered_wall_03'))
floor = lib.box('floor', (4, 6, 0.04), (0, 0, 0.02), tile=1.5, bevel=0)
lib.assign(floor, lib.ph_material('oak_wood_planks'))
crate = lib.box('crate', (0.8, 0.8, 0.8), (0.6, 0.5, 0.44), tile=1.0, bevel=0.02)
lib.assign(crate, lib.ph_material('worn_brick_wall'))
col = lib.box('col_crate', (0.8, 0.8, 0.8), (0.6, 0.5, 0.44), bevel=0)
col['collider'] = 'box'
lib.point((-1, -1, 2.4), power=120)
lib.sun((60, 0, 40), strength=3)
rail = [(0, -2.8, 1.2), (0, 0, 1.3), (0, 2.8, 1.2)]
lib.lightmap_bake([room, floor, crate], 'smoke', rail, size=512, samples=32)
lib.export_space('smoke', [room, floor, crate], [col], rail)
