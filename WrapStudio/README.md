# Boxster Wrap Studio

[Open Wrap Studio](https://charliemorris56.github.io/WrapStudio/index.html) to preview a design on a 2009 Porsche Boxster 987.2 in your browser.

[Read the guide](https://charliemorris56.github.io/WrapStudio/README.html) · [Compare 3D and Photo](https://charliemorris56.github.io/WrapStudio/README.html#compare) · [Tilt the Alpine Dusk photo](https://charliemorris56.github.io/WrapStudio/index.html?design=alpine-dusk&mode=photo&view=side&tilt=65%2C-25) · [See Alpine White at night](https://charliemorris56.github.io/WrapStudio/index.html?design=alpine-white&night=1)

## Try a wrap

1. Start with **Original**, **Alpine White**, **Alpine Black**, **Alpine Dusk** or **Red Stripe**. Dusk adds blue shadows and warm peaks to the black Alpine artwork. All three Alpine prints include cloud streaks on the front, rear and side suns.
2. To try your own artwork, choose **Upload image** or drop a PNG, JPEG or WebP onto the page. Transparent areas reveal the base colour.
3. Select **Repeat** for a pattern, **Both sides** for a door graphic or **Bonnet** for front artwork. Adjust scale, rotation and position. Compare gloss, satin and matte finishes.
4. Pick **Side** and switch between **3D** and **Photo** to compare the body and the wrap at a similar angle and scale. In **3D**, drag to orbit, or lower the black roof to see the red interior.
5. Switch on **Night** to compare the wrap under warm street lamps and cool fill light. The moon and sun button in the header controls the editor theme independently. The browser remembers this choice when local storage is available.

## Move a photo

In **Photo**, drag the car at 100% to tilt the view slightly. This works on the front, side and rear photos, including with custom artwork and Night lighting. Click or tap a detail to zoom in, then drag to pan. Scroll, pinch or use the zoom buttons for finer control. Use the centre button between − and + to return to the original view.

With the preview focused, use **Shift + arrow keys** to tilt, **Left** and **Right** to change photos, **+** and **−** to zoom and **0** to reset the view.

## Save and share

- **Save image** downloads the current view as a PNG up to 3,200 pixels on its longest edge. In **Photo** mode, turn on **Cutout** to save the whole car against transparency, regardless of zoom.
- **Copy link** reopens a built-in design with its view preset, photo tilt, lighting, colour, finish and applicable roof or cutout settings. Manual zoom, pan and 3D orbit positions stay local.
- Uploaded artwork stays in the browser. Save a PNG before resetting, reloading or leaving the editor.

## Run locally

Open [index.html](index.html) in a browser with WebGL 2 enabled. The page bundles its artwork, Three.js and OrbitControls. No build step or server is required.

## Model and artwork

Three.js builds the body from cross sections and dimensions based on the owner's Boxster and [Porsche's 2009 UK Boxster brochure](https://porschecarshistory.com/wp-content/old/brochures5/26/2009%20987%20Boxster%20UK.pdf). The 19-inch wheel fitment was estimated from the photos. Use the preview to compare designs. For cutting vinyl, use measured templates from an installer.

To refine the body, we used SAM 2.1 to isolate the car in frames from a walk-around video. NVIDIA nvdiffrast helped fit the model to those silhouettes, and Blender checked the clearance between the tyres and body panels. The browser builds the revised geometry directly from JavaScript. The video and fitting tools stay on the development machine.

The model measures 4,342 mm long, 1,801 mm wide across the body and 1,292 mm high with the roof raised. The wheelbase is 2,415 mm. The five groups of three spokes follow the Turbo I wheel design, with 235/35 ZR 19 front and 265/35 ZR 19 rear tyres from [Porsche’s Tequipment wheel table](https://files.porsche.com/filestore/download/italy/none/987-bo-catalogue-tequipment/default/169c65a5-19ee-4ef9-b3de-610a37f919f9/Download-Tequipment-Boxster-%28PDF%3B-2%2C8-MB%29.pdf#page=16).

- `boxster.js` creates the body, lights, trim, glazing and folding roof.
- `wheels.js` builds the alloy wheels, tyres, brakes and enamel crests.
- `cabin.js` creates the right-hand-drive interior, instruments and red leather seats.
- `art.js` lays out the built-in designs using artwork from `alpine-images.js`.
- `red-stripe.js` draws the racing stripes on the body and windscreen pillars. The fabric roof stays black for every design.
- `street.js` builds a night scene with road reflections, warm and cool lights and the waterfront backdrop in `night-sky.js`.
- `photo-view.js` maps the artwork onto a calibrated surface for each photo. `photo-masks.js` separates painted panels, trim and lamps. `photo-images.js` loads on the first photo request.
- `photo-motion.js` back-projects the calibrated distances in `photo-depth.js` into 3D. A vertex shader projects oriented surface patches into the new view. Each patch samples the current wrap and blends with its neighbours using a Gaussian footprint.
- `studio.js` shares print placement between the model and photos and handles the camera, themes, links and export.
- `studio.css` defines the responsive editor and theme colours.

The owner supplied the three car photos. AI-assisted cutouts remove their backgrounds, clean up reflections and replace the registration. The waterfront backdrop was generated for this preview. The [Flat Six Classics 2009 Boxster gallery](https://www.flatsixclassics.co.uk/listings/porsche-987-2-boxster-2-9-2009/) provided additional visual reference. Photo proportions, vinyl placement and lighting are approximate.

## How far can a photo move?

Each photo supplies just one view. [Depth Anything V2 Small](https://github.com/DepthAnything/Depth-Anything-V2) estimated relative depth locally. Wheel centres, the roof, mirrors and bumper landmarks helped calibrate the results. The site loads the resulting depth samples on demand. It can open a Photo link without building the full car.

This is a limited, depth-based view of the visible surface. Classical [3D Gaussian Splatting](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) fits a scene from multiple overlapping views. With the three separate angles here, a wider movement can stretch edges or reveal gaps. Use **3D** for a full orbit, the opposite flank or the cabin.

The daytime reflections use a compact encoding of [Farm Road by Dario Barresi](https://polyhaven.com/a/farm_road) from Poly Haven (CC0). The panorama is bundled in `day-sky.js` so it works offline.

The bundled Three.js code is distributed under its [MIT licence](vendor/three.LICENSE.txt).
