/**
 * Map labels are plain DOM (rendered by the HUD) so they never depend on
 * the 3D tree mounting in time. The scene projects each planet into screen
 * space every frame and moves the label element registered here.
 */
export const mapLabelEls = new Map<string, HTMLElement>();
