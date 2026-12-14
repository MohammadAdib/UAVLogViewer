// The vehicle model uploaded in the 3D settings: an STL converted to glb (stlToGlb.js), kept in
// IndexedDB so that it stays across visits, and shown through store.customModel ({ name, url }, a
// blob URL CesiumViewer draws instead of the built-in model; null for the built-in one).
import { store } from "@/shared/stores/index.js";
import { stlToGlb } from "./stlToGlb.js";

const DB = "uav-log-viewer";
const MODELS = "models";
const KEY = "vehicle";

function openDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB, 1);
        request.onupgradeneeded = () =>
            request.result.createObjectStore(MODELS);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// one request on the models store, resolved with its result
async function withModels(mode, makeRequest) {
    const db = await openDb();
    try {
        return await new Promise((resolve, reject) => {
            const request = makeRequest(
                db.transaction(MODELS, mode).objectStore(MODELS),
            );
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
}

function show(record) {
    if (store.customModel) {
        URL.revokeObjectURL(store.customModel.url);
    }
    store.customModel = record
        ? {
              name: record.name,
              url: URL.createObjectURL(
                  new Blob([record.glb], { type: "model/gltf-binary" }),
              ),
          }
        : null;
}

// the model saved on an earlier visit, if there is one
export async function restoreVehicleModel() {
    if (store.customModel) {
        return;
    }
    try {
        const record = await withModels("readonly", (models) =>
            models.get(KEY),
        );
        if (record) {
            show(record);
        }
    } catch (e) {
        console.warn("could not read the saved vehicle model:", e);
    }
}

// Converts and shows an STL file; throws when it isn't one. Saved for later visits when the
// browser allows it (it still shows for this visit otherwise).
export async function setVehicleModel(file) {
    const record = { name: file.name, glb: stlToGlb(await file.arrayBuffer()) };
    try {
        await withModels("readwrite", (models) => models.put(record, KEY));
    } catch (e) {
        console.warn("could not save the vehicle model:", e);
    }
    show(record);
}

// back to the built-in model
export async function clearVehicleModel() {
    show(null);
    try {
        await withModels("readwrite", (models) => models.delete(KEY));
    } catch (e) {
        console.warn("could not delete the saved vehicle model:", e);
    }
}
