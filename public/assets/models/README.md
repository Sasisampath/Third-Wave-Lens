# 3D & AR Model Asset Contract (`public/assets/models/`)

This directory is reserved for production-ready 3D assets delivered by the 3D/AR creative workflow.
All paths below are already wired to the PostgreSQL `menu_items` table (`model_glb_path`, `model_usdz_path`, `dimensions_cm`).

## Expected Files & Real-World Table Dimensions

| Menu Slug | Android / WebGL Asset | iOS Quick Look Asset | Real-World Scale (Width × Depth × Height) | Origin / Pivot |
| :--- | :--- | :--- | :--- | :--- |
| `cappuccino` | `cappuccino.glb` | `cappuccino.usdz` | `9.5 cm × 9.5 cm × 9.2 cm` (`0.095m × 0.095m × 0.092m`) | Bottom-center (`y = 0`) on saucer base |
| `iced-latte` | `iced-latte.glb` | `iced-latte.usdz` | `8.8 cm × 8.8 cm × 14.5 cm` (`0.088m × 0.088m × 0.145m`) | Bottom-center (`y = 0`) on glass base |
| `butter-croissant` | `butter-croissant.glb` | `butter-croissant.usdz` | `15.0 cm × 8.5 cm × 5.8 cm` (`0.150m × 0.085m × 0.058m`) | Bottom-center (`y = 0`) on plate/pastry base |

## Technical Requirements

1. **Scale**: 1 unit = 1 meter (glTF 2.0 standard) so `<model-viewer>` places the cup/pastry at true café-table scale in WebXR / Scene Viewer / iOS Quick Look.
2. **File Size Target**: `< 3 MB` per `.glb` (Draco + KTX2/WebP compressed) and `< 4 MB` per `.usdz` for fast mobile 4G loading.
3. **Materials**: PBR metallic/roughness, subtle ceramic specular & espresso crema roughness; avoid unbaked transparent glass artifacts in Quick Look by using simple alpha blend on iced-latte cup walls.
4. **Drop-in Activation**: Simply place the `.glb` and `.usdz` files here with the exact filenames above. The frontend automatically detects `HEAD` availability and switches from the placeholder preview stage to live interactive `<model-viewer>` 3D + AR placement.
