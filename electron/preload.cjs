const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("satcommand", {
  getHealth: () => ipcRenderer.invoke("sat:health"),
  getImages: () => ipcRenderer.invoke("sat:images"),
  getIssPosition: () => ipcRenderer.invoke("sat:iss"),
  getObservations: () => ipcRenderer.invoke("sat:observations"),
  downloadImage: (image) => ipcRenderer.invoke("sat:download-image", image),
  listLibrary: () => ipcRenderer.invoke("sat:list-library"),
  openExternal: (url) => ipcRenderer.invoke("sat:open-external", url)
});
