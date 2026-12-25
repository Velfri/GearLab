# GearLab

[Open GearLab](https://velfri.github.io/GearLab/) | [Українська версія](README.uk.md)

Mechanical gear designer with 2D drawing, 3D animation and export to STEP, STL, 3MF, SVG, DXF and DWG. The interface is available in Ukrainian and English.

Open `index.html` in a browser. Calculation and export work locally, even without the Internet. 3D viewing requires WebGL 2.

![Section and selected eccentric neck](docs/section.png)

[Start of work](#start-of-work) · [Input shaft](#cycloidal-reducer-input-shaft) · [Files](#files) · [Development](#development)

[Report on pre-production verifications and limitations](docs/verification.md)

## Draft and restore

GearLab saves a local copy in the browser as you edit. After refreshing the page, the options, tab and appearance settings are restored. In the current tab, its own copy has priority. The new tab uses the latest available copy at the same address. This is one shared backup, so keep individual projects in files.

**Not saved** refers to parameter and name changes. For such changes, the browser may ask for confirmation before exiting or updating. Display of the dialog depends on the browser and previous interaction with the page. Private mode, wiping data, changing the file path, or locking storage can prevent recovery.

**Save .gl** or Ctrl+S starts downloading a copy and resets the flag. GearLab does not have write access to the open file. If you canceled the download in the browser, try saving again.

## Publishing to GitHub Pages

1. Unzip the archive. If you upload files through a browser, select **Add file → Upload files** in the repository and upload the contents of the archive. At the root of the branch `main` should be `index.html`. This one file is enough to run.
2. Save the changes via **Commit changes**.
3. Open **Settings → Pages → Build and deployment**. Under **Source**, select **Deploy from a branch**.
4. Select `main` branch, `/ (root)` folder and click **Save**. Once deployed, the site link will appear in the Pages section.

[Configuring Publishing in GitHub Documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages)

## Start of work

- Click the name of the current transmission at the top of the panel. Planetary, cycloidal, wave, cylindrical, two-stage, internal, bevel, worm, rack, belt and chain gears and separate gear are available.
- **Holes** specify the individual diameters of suns, groups of satellites, gears, wheels, shafts, rollers or fingers. Zero means a solid part. The diameters of the crown fasteners are specified separately.
- **3D profile** sets the width. For planetary, cylindrical, two-stage, internal gears and a separate gear, there are straight, helical, double helical with a groove and herringbone teeth. For oblique teeth, enter the normal module. The slope of adjacent parts is adjusted automatically.
- In the planetary scheme, select the input, fixed link and output. The role change swaps the two links. The teeth of the crown are determined by the formula Zв = Zс + 2 × Zsat. Editing the crown changes the satellites. An additional carrier plate can be enabled in the 3D tab.
- In the cycloidal transmission, you can install two discs with a shift of 180°. In wave transmission, there are two waves and a difference of two teeth. In the assembly, the wheel is deformed. A separate export or layout gives a round blank.
- **Appearance** toggles Blueprint, Light and Dark, Units, Grid, Axes and Captions themes. In 3D, layers of a multi-layer assembly can be exploded. This option is for viewing only.
- Spacebar starts animation. A minus sign indicates reverse motion. Rotations are set in the playback panel. The mouse wheel changes the scale, a double click restores the view. In 3D, dragging rotates the model, while Shift and dragging move it.

## Strain Wave Gearing

In **Parameters → Transmission Scheme**, the roles of **Input**, **Fixed**, and **Output** are assigned to the wave generator, the flexspline, and the circular spline. If a role is already assigned, the two components swap roles. Six combinations are available. When switching, the animation restarts from a zero-degree angle. In speed-increase mode, the gear ratio is expressed as 1 to the number of output revolutions per input revolution.

For a flexspline with 80 teeth, a circular spline with 82 teeth, and an input via the wave generator at 15 rpm, the following values ​​are obtained:

| Fixed Component | Output | Gear Ratio | Output Speed ​​|
|---|---|---|---|
| Circular Spline | Flexspline | 80 / 2 = 40 | −0.375 rpm |
| Flexspline | Circular Spline | 82 / 2 = 41 | +0.366 rpm |

Open [Example 41 : 1](examples/StrainWave-41-1.gl) or select it from the **Examples** menu. Enable **View → Motion Labels** to track the rotation. For version 2.7 files, the selected fixed component is preserved. In earlier versions, the circular spline is fixed by default. The kinematics correspond to [Harmonic Drive schemes 1 and 2](https://legacy.harmonicdrive.net/media/support/catalogs/pdf/csf-csg-catalog.pdf#page=6). The tooth profile geometry and deformation are simplified. 

## Cycloidal Reducer Input Shaft

In the **Examples** menu, open **Dual-Disc · 23 : 1**. On the **Parameters** tab, adjust the input shaft diameter and eccentricity. The **Holes** tab displays a side view of the shaft, along with its length and limiting diameter.

| Parameter | Effect on the Model |
| --- | --- |
| Disc hole Ø | Defines the space for the eccentric journal. |
| Input shaft Ø | Sets the diameter for both ends of the shaft. A value of 0 removes the shaft from the model and export files. |
| Eccentric clearance | The radial distance between the journal and the disc hole. The journal diameter equals the hole diameter minus twice the clearance. |
| Extension on each side | Added to the shaft length on both sides of the disc stack. |

With a 15 mm hole and 0.1 mm clearance, the journal diameter is 14.8 mm. Given an eccentricity of 1.25 mm, the shaft diameter must be less than 12.3 mm to ensure the entire cross-sectional area of ​​the shaft end remains within the journal boundary. This is a geometric limit; fits and structural strength must be verified separately.

For a dual-disc configuration, the model includes two journals offset by 180°. Select **Export → STEP, STL, or 3MF → Shaft with Eccentric** to generate a single solid part. This part is also included in the assembly and layout views. SVG, DXF, and DWG exports show the end-view projection. The outlines of the journals in this view indicate the shoulders of the shaft.

## Bearings and Cross-Section

Open the [two-disk example](examples/Cycloidal-custom.gl) using Ctrl+O. In **3D → Cross-Section**, select X, Y, or Z; move the slider, toggle the visible side, and press the spacebar to animate. The cross-section view does not affect the export.

For disks, satellites, the driven cylindrical gear, or an individual gear, select **Bores → Custom Dimensions**. Enter the inner diameter *d*, outer diameter *D*, and width *B*. Existing .gl files that include a bearing will open with the corresponding manually entered dimensions. The **No Bearing** mode also results in a manually defined bore.

| Dimension | Relationship |
| --- | --- |
| Bore diameter | D + ΔD |
| Journal or shaft diameter | d − Δd |
| Width clearance | h − B |

Both adjustments apply to the diameter. A positive value creates a clearance fit, while a negative value creates an interference fit. You can also edit the resulting diameters directly; the program will then recalculate the corresponding adjustment value. Zero represents the nominal dimension. The allowed input range for adjustments is −5 to +5 mm. Always verify tolerances and assembly requirements before manufacturing.

The bore is a through-hole. Its length equals the thickness *h*, which can be adjusted on the same tab. This thickness must be at least *B*. The width *B* defines the space required for the bearing. Shoulders for bearing rings are not included. The export contains only the components of the mechanism itself. In a cycloidal drive, the diameter of the neck alters the geometry of the eccentric shaft. The diameters of the input shaft ends are specified separately. In a planetary gear set, the shaft diameter determines the size of the holes for the axes on the carrier plate. For an individual gear or a cylindrical gear pair, this represents the calculated dimension for the external shaft.

## Dimensional Diagrams and Highlighting

Click on a component in the 2D or 3D view, on its label in the 2D view, or on a row name within the **Transmission Scheme** table. Highlighting reveals the component's outline and function. Clicking a row name does not alter the diagram. To remove the highlighting, click the selected component again, click an empty area, or press the Esc key. Dragging allows you to rotate the 3D model or pan the 2D drawing. When the carrier plate is hidden, selecting the carrier highlights the path and centers of the planet gears.

Click on a parameter name or its input field. A callout appears in both the 2D and 3D views, indicating the value on the corresponding component. You can enter a numerical value, drag the parameter, or use the adjustment buttons. To confirm, press Enter, press Esc, or click outside the input field. Pressing Esc also clears the selection. Use Ctrl+Z to undo a change.

The diagrams in the panel display bearing diameters and widths, the position of the pin within the disc hole, the center distance, the rim with its mounting features, and the width of the component. Where applicable, you can click directly on a dimension within the diagram. For axial dimensions, it is often more convenient to use the 3D view. Auxiliary circles are indicated by dashed lines. Markups, cross-sections, and highlighting exist only in the view.

## Files

### Printing with GearLab 2.9

Choose **Export → 3MF** for Bambu Studio. This is the initial export format in 3D view. For 3MF and STL, the dialog estimates the triangle count for the selected part, layout or assembly.

* **As modeled** keeps the original contours. Use it to check contact or preserve small clearances.
* **Compact** resamples the cross section with a target chord error of 0.01 mm. This is a sampled profile estimate. Spatial errors and print tolerances can differ. Both modes use the same bore resolution.

Straight extrusions now use planar STEP faces between profile points. Holes stay cylindrical and helical surfaces use splines. The STEP file can be larger. The importing program determines the final triangle count. Print gears separately when the assembled flanks touch.

Ctrl+S saves the current design and visualization settings as a `.gl` file. This is a JSON-based GearLab format that includes a version field. Ctrl+O opens `.gl` files as well as legacy `.json` projects. Examples can be found in the application menu and the `examples` folder.

| Format | Content |
| --- | --- |
| STEP AP214 | B-rep solids without a parametric tree. The tooth profile is discretized, and helical surfaces are approximated using splines. Profile error targets of 0.05, 0.01, 0.005, and 0.001 mm are available. The value shown represents the maximum measured chordal deviation across a sample of the model's transverse profiles. Actual spatial surface deviation may vary. |
| 3MF | An assembly (grouped) or individual parts, in millimeters. |
| STL | Binary triangular mesh. Open in millimeters. |
| SVG, DXF, DWG | Closed planar contours, in mm. In DWG and DXF files, each part is placed on its own layer. For helical gears, the reference cross-section is preserved; for bevel gears, the projection of the large end (outer cone) is used. |

## Backlash and Part Positioning

Access the **Backlash** settings for planetary, external, internal, or two-stage gear drives. To evaluate output travel, the input and the fixed component are treated as stationary. Tooth backlash (side clearance) is specified at the pitch circle for each gear pair within the transverse cross-section. Radial clearance is determined by a specific coefficient multiplied by the normal module. 

- **Working side:** Rotates the parts until they are nearly in contact, in a specified direction. This is the default mode for new projects and files that lack an alignment field.
- **Centered:** Distributes the backlash (gap) equally to both sides. This replicates the positioning used in the previous version.
- **Reverse:** Shifts the backlash to the opposite direction. The positioning of the parts affects the animation and the export of the assembly. The tooth dimensions remain unchanged.

The algorithm calculates the rotation limits—defined by the point where a polyline vertex meets a line segment of the opposing contour—within both coordinate systems. It evaluates 96 phases per step, utilizing symmetry. If the clearance falls below −0.0005 mm, GearLab performs a refined profile analysis to detect segment intersections within the critical phase. If an intersection is confirmed, the user must explicitly select the "Export despite risk" option. The output range is estimated based on the limits of individual pairs. For planetary gear sets, the nominal angle (in radians) is calculated as the sum of the two backlash values, divided by either the pitch radius of the output gear  or the sum of the sun and ring gear radii (if the carrier serves as the output). For helical gears, a conservative offset is applied, accounting for the specific phases. This check is discrete and does not guarantee the total absence of all spatial collisions.

For cycloidal drives, specific estimates are provided for the travel of the disc and pins, assuming the eccentric is fixed at the zero position. For strain wave (harmonic) drives, a geometric estimate is provided for the travel of the selected output from the zero position, assuming the input is fixed. Actual rigidity and manufacturing precision affect the resulting backlash.

To verify the gear mesh in Bambu Studio, use **3MF → Mechanism Assembly**. This appears as a single grouped object containing individual components. For printing, select the specific part or layout you wish to print. Note that gear teeth positioned for operation may fuse together during the printing process. When exporting as an SVG, you can choose between filled shapes (with holes) and outlines (for cutting). In a planetary assembly, the filled view obscures the top carrier plate, which can be exported separately.

## Motion Visualization

- In a belt drive, the length of an open belt is displayed relative to the center distance. This represents the sum of two straight segments and two arcs of contact (determined by the specified diameters), without accounting for belt thickness or tension. Tick marks indicate the rotation of the pulleys. A yellow stripe helps track the full path of the belt.
- In a chain drive, one full rotation of the driving sprocket advances the chain by a number of pitches equal to the number of teeth on the sprocket. The lower strand sags to accommodate an even number of chain links. This is a kinematic approximation; it does not calculate chain tension or deformation.
- In a cycloidal drive, the yellow eccentric rotates around the axis of the input shaft. For 3D configurations involving two discs, you can select "View → Explode 3D Levels" to visualize both phases. This "explosion" of components affects only the visual display.
- All 12 transmission types feature small markers to help track motion. These can be hidden via **View → Motion Markers**. Note that these markers are not included in exported files.

## Model Limitations

This tool is designed for geometry and kinematics. The output does not include engineering verification regarding strength, thermal performance, service life, load capacity, or full contact cycle analysis. Before manufacturing, please verify tooth profiles, undercutting, fits, clearances, potential collisions, and manufacturing tolerances within your CAD software. An input shaft is available for the cycloidal drive configuration. The internal structure of bearings and the housing are not modeled. The shape of the transitions at the tooth roots is simplified.

The wave model uses an approximate sinusoidal profile and kinematic deformation, without calculating elasticity. The bevel gear pair uses an approximate involute profile projected onto the development of the supplementary cone. The worm gear features a cylindrical gear without tooth profile generation (enveloping). Sprockets have approximated roller pockets. For belt and chain drives, only the pulleys or sprockets are exported. The motion of the rack repeats cyclically within the span of a single pitch.

## Development

Development requires Node.js 20 (or newer) and npm. Run the following commands in the project root:

```sh
npm ci
npm test
npm run build
```

The tests verify mesh watertightness, shaft geometry and export, chain clearances, kinematics, and the examples located in the `examples/` folder. The build process embeds styles, libraries, and fonts into `index.html`. If you make changes to the `src/` directory, please update this file along with the source code.

Dependencies are listed in [package.json](package.json). Licenses for third-party libraries and fonts are collected in [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).

## Use and attribution

You may freely use, copy, modify, and share the original parts of GearLab for any purpose, including commercially. I would appreciate a mention as the author of GearLab, but it is not required.

Third-party components remain subject to their own licenses.
