# Boxster Wrap Studio

[Open Wrap Studio](https://charliemorris56.github.io/WrapStudio/index.html) to preview a design on a 2009 Porsche Boxster 987.2 in your browser.

## Try a wrap

1. Choose **Original**, **Alpine White**, **Alpine Black** or [Red Stripe](https://charliemorris56.github.io/WrapStudio/index.html?design=red-stripe). Use **Copy link** to share the selected design. Uploaded images stay on your device.
2. Select **Upload image** to try a PNG, JPEG or WebP. Transparent areas reveal the base colour.
3. Use **Repeat** for a pattern, **Both sides** for a door graphic or **Bonnet** for artwork on the front. Adjust the scale, rotation and position.
4. Compare gloss, satin and matte finishes. Drag to rotate, scroll or pinch to zoom, or pick a camera view. **Cabin** lowers the roof to show the red interior.
5. Select **Save image** to download the current view as a PNG up to 3,200 pixels on its longest edge.

The moon and sun button switches the editor and preview background between light and dark. The browser remembers this preference when local storage is available. The car lighting stays the same in both modes.

Uploaded artwork stays in the browser. Save a preview before resetting or reloading, as either action clears the current design.

## Run locally

Open [index.html](index.html) in a browser with WebGL 2 enabled. The page bundles its artwork, Three.js and OrbitControls. No build step or server is required.

## Model and artwork

The body is a procedural approximation based on photographs and [Porsche's 2009 UK Boxster brochure](https://porschecarshistory.com/wp-content/old/brochures5/26/2009%20987%20Boxster%20UK.pdf). The 19-inch wheel fitment was estimated from the photos. Use the preview to compare designs. For cutting vinyl, use measured templates from an installer.

The model measures 4,342 mm long, 1,801 mm wide across the body and 1,292 mm high with the roof raised. The wheelbase is 2,415 mm. The five groups of three spokes follow the Turbo I wheel design, with 235/35 ZR 19 front and 265/35 ZR 19 rear tyres from [Porsche’s Tequipment wheel table](https://files.porsche.com/filestore/download/italy/none/987-bo-catalogue-tequipment/default/169c65a5-19ee-4ef9-b3de-610a37f919f9/Download-Tequipment-Boxster-%28PDF%3B-2%2C8-MB%29.pdf#page=16).

- `boxster.js` creates the body, lights, trim, glazing and folding roof.
- `wheels.js` builds the alloy wheels, tyres, brakes and enamel crests.
- `cabin.js` creates the right-hand-drive interior, instruments and red leather seats.
- `art.js` lays out the built-in designs using artwork from `alpine-images.js`.
- `red-stripe.js` draws the racing stripes on the body and windscreen pillars. The fabric roof stays black for every design.
- `studio.js` handles rendering, image placement, camera controls, themes and export.
- `studio.css` defines the responsive editor and theme colours.

The bundled Three.js code is distributed under its [MIT licence](vendor/three.LICENSE.txt).
