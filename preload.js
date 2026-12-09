'use strict';
const { contextBridge } = require('electron');

// Пока приложению наружу ничего не нужно. Сюда позже добавятся агенты и доступ к ПК по запросу.
contextBridge.exposeInMainWorld('office', { isApp: true, version: '0.1.0' });
