"""Run on the directory produced by node tests/fixtures.mjs."""
import sys, pathlib
import numpy as np
import trimesh
from OCP.STEPControl import STEPControl_Reader
from OCP.StlAPI import StlAPI_Reader
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepBndLib import BRepBndLib
from OCP.Bnd import Bnd_Box
from OCP.TopAbs import TopAbs_SOLID, TopAbs_FACE
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS_Shape, TopoDS
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.GeomAbs import GeomAbs_Cylinder
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps
from OCP.IFSelect import IFSelect_RetDone

def bounds(shape):
    box=Bnd_Box()
    BRepBndLib.AddOptimal_s(shape,box,False,False)
    return np.array(box.CornerMax().Coord())-np.array(box.CornerMin().Coord())

import lib3mf
wrapper=lib3mf.get_wrapper()
def read3mf(path):
    model=wrapper.CreateModel()
    reader=model.QueryReader("3mf")
    reader.ReadFromFile(str(path))
    assert model.GetUnit().name=="MilliMeter"
    it=model.GetMeshObjects()
    shapes=[]
    while it.MoveNext():
        g=it.GetCurrentMeshObject()
        assert g.IsManifoldAndOriented() and g.IsValid()
        shapes.append(trimesh.Trimesh([v.Coordinates[:] for v in g.GetVertices()],[t.Indices[:] for t in g.GetTriangleIndices()],process=False))
    return shapes

def check_contacts(folder):
    from OCP.BRepAlgoAPI import BRepAlgoAPI_Common
    for pair in ["internal","external"]:
        for gap in ["zero","gap"]:
            solids=[]
            for i in range(2):
                reader=STEPControl_Reader()
                filename=folder / f"{pair}-{gap}-{i}.step"
                assert reader.ReadFile(str(filename))==IFSelect_RetDone
                reader.TransferRoots()
                solid=reader.OneShape()
                assert BRepCheck_Analyzer(solid).IsValid()
                solids.append(solid)
            op=BRepAlgoAPI_Common(*solids)
            assert op.IsDone()
            prop=GProp_GProps()
            BRepGProp.VolumeProperties_s(op.Shape(),prop,1e-7)
            print(pair,gap,"common mm^3",prop.Mass(),flush=True)
            # Very small booleans are sensitive to the profile discretisation.
            assert (prop.Mass()>1e-8 if gap=="zero" else abs(prop.Mass())<1e-8)

def check(folder):
    expected_files={"cycloidal","helical","pinion","planetary","ring","seat-carrier","seat-disc","seat-shaft","shaft","sun"}
    assert expected_files.issubset({p.stem for p in folder.glob("*.step")})
    check_contacts(folder / "contact")
    for file in sorted(folder.glob('*.step')):
        print(file.stem,flush=True)
        reader=STEPControl_Reader()
        assert reader.ReadFile(str(file))==IFSelect_RetDone
        reader.TransferRoots()
        shape=reader.OneShape()
        valid=BRepCheck_Analyzer(shape).IsValid()
        solids=TopExp_Explorer(shape,TopAbs_SOLID)
        n=0
        while solids.More():
            n+=1
            solids.Next()
        prop=GProp_GProps()
        BRepGProp.VolumeProperties_s(shape,prop,1e-7)
        print('STEP',n,valid,bounds(shape),prop.Mass(),flush=True)
        stl=file.with_suffix('.stl')
        m=trimesh.load_mesh(stl)
        print('STL',m.is_watertight,m.is_winding_consistent,m.extents,m.volume,flush=True)
        objs=read3mf(file.with_suffix(".3mf"))
        obj=trimesh.util.concatenate(objs)
        print("3MF",len(objs),obj.is_watertight,obj.extents,obj.volume,flush=True)
        assert valid and n==len(objs)>0
        assert m.is_watertight and m.is_winding_consistent and obj.is_watertight
        assert prop.Mass()>0 and abs(prop.Mass()/m.volume-1)<.005
        assert abs(obj.volume/m.volume-1)<1e-5
        assert np.allclose(obj.extents,m.extents,atol=1e-4)
        assert np.allclose(bounds(shape),m.extents,atol=.025)
        expected={"shaft":[17.3,14.8,37],"cycloidal":[116,116,37],"planetary":[111,111,12],"ring":[111,111,12]}
        if file.stem in expected:
            assert np.allclose(bounds(shape),expected[file.stem],atol=.001)
        expected_bores={"seat-disc":27.34,"seat-shaft":13.52,"seat-carrier":10.58}
        if file.stem in expected_bores:
            faces=TopExp_Explorer(shape,TopAbs_FACE)
            diameters=[]
            while faces.More():
                surface=BRepAdaptor_Surface(TopoDS.Face(faces.Current()))
                if surface.GetType()==GeomAbs_Cylinder:
                    diameters.append(2*surface.Cylinder().Radius())
                faces.Next()
            print("cylinder diameters",sorted(set(diameters)))
            assert any(abs(x-expected_bores[file.stem])<1.e-6 for x in diameters)
        if n==1:
            stlshape=TopoDS_Shape()
            assert StlAPI_Reader().Read(stlshape,str(stl))
            assert np.allclose(bounds(stlshape),m.extents,atol=.001)
            print('STL OCCT',bounds(stlshape),flush=True)

if __name__=='__main__':
    check(pathlib.Path(sys.argv[1]))


