"use client";

import { forwardRef, useImperativeHandle } from 'react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type { StoreProduct } from '../lib/types';
import { modelToSlug } from '../lib/specs-parser';
import { generateProductPostPng } from '../lib/product-post-image';

export interface ClientPostGeneratorRef {
    generatePost: (products: StoreProduct[], categories: string[] | undefined, postText: string) => Promise<void>;
}

const yieldToBrowser = () => new Promise<void>((r) => setTimeout(r, 0));

interface DirectoryHandleLike {
    getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<DirectoryHandleLike>;
    getFileHandle: (name: string, options?: { create?: boolean }) => Promise<{
        createWritable: () => Promise<{ write: (data: Blob | string) => Promise<void>; close: () => Promise<void> }>;
    }>;
}

async function assertPng(blob: Blob): Promise<void> {
    const head = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (blob.size < 1024 || magic.some((b, i) => head[i] !== b)) {
        throw new Error('Generated image is not a valid PNG');
    }
}

/**
 * Bulk post-image generation: renders every product with the approved
 * canvas design (product-post-image.ts) and saves real PNG blobs to a
 * chosen folder (File System Access) or a ZIP download.
 */
export const ClientPostGenerator = forwardRef<ClientPostGeneratorRef, { onProgress: (msg: string) => void }>(
    function ClientPostGenerator(props, ref) {
        useImperativeHandle(ref, () => ({
            generatePost: async (products, categories, postText) => {
                let laptopFolderHandle: DirectoryHandleLike | null = null;
                let pcFolderHandle: DirectoryHandleLike | null = null;
                let targetFolderHandle: DirectoryHandleLike | null = null;
                let useZip = true;

                if ('showDirectoryPicker' in window) {
                    try {
                        const dirHandle = await (
                            window as unknown as {
                                showDirectoryPicker: (opts: object) => Promise<DirectoryHandleLike>;
                            }
                        ).showDirectoryPicker({ mode: 'readwrite', id: 'hi-sense-post-generation' });
                        useZip = false;
                        const dateStr = new Date().toISOString().slice(0, 10);
                        let suffix = '';
                        let counter = 1;
                        while (!targetFolderHandle) {
                            try {
                                await dirHandle.getDirectoryHandle(`${dateStr}${suffix}`);
                                counter++;
                                suffix = `(${counter})`;
                            } catch (e) {
                                if (e instanceof DOMException && e.name === 'NotFoundError') {
                                    targetFolderHandle = await dirHandle.getDirectoryHandle(`${dateStr}${suffix}`, {
                                        create: true,
                                    });
                                } else {
                                    throw e;
                                }
                            }
                        }
                        laptopFolderHandle = await targetFolderHandle.getDirectoryHandle('Laptop', { create: true });
                        pcFolderHandle = await targetFolderHandle.getDirectoryHandle('PC', { create: true });
                    } catch (e) {
                        if (e instanceof DOMException && e.name === 'AbortError') {
                            throw new Error('Folder selection was cancelled. Generation aborted.');
                        }
                        console.warn('Directory picker failed, falling back to ZIP:', e);
                        useZip = true;
                    }
                }

                let filtered = products;
                if (categories && categories.length > 0) {
                    const lowerCats = new Set(categories.map((c) => c.toLowerCase()));
                    filtered = products.filter((p) => lowerCats.has(p.category.toLowerCase()));
                }

                const zip = new JSZip();
                const usedNames = new Set<string>();
                const uniqueName = (base: string): string => {
                    let name = base;
                    let n = 2;
                    while (usedNames.has(name)) {
                        name = base.replace(/\.png$/, `-${n}.png`);
                        n++;
                    }
                    usedNames.add(name);
                    return name;
                };

                const saveFile = async (filename: string, data: Blob | string, subfolder?: 'Laptop' | 'PC') => {
                    if (useZip) {
                        zip.file(subfolder ? `${subfolder}/${filename}` : filename, data);
                        return;
                    }
                    const folderHandle =
                        subfolder === 'Laptop' ? laptopFolderHandle : subfolder === 'PC' ? pcFolderHandle : targetFolderHandle;
                    const fileHandle = await folderHandle!.getFileHandle(filename, { create: true });
                    const writable = await fileHandle.createWritable();
                    await writable.write(data);
                    await writable.close();
                };

                let skipped = 0;
                for (let i = 0; i < filtered.length; i++) {
                    const product = filtered[i];
                    const isLaptop = product.category.toLowerCase() === 'laptop';
                    props.onProgress(`Generating ${i + 1}/${filtered.length}: ${product.model}...`);
                    try {
                        const blob = await generateProductPostPng(product);
                        await assertPng(blob);
                        const filename = uniqueName(
                            `${isLaptop ? 'laptop' : 'pc'}_${modelToSlug(product.model) || 'product'}.png`
                        );
                        await saveFile(filename, blob, isLaptop ? 'Laptop' : 'PC');
                    } catch (itemErr) {
                        console.warn(`Skipped "${product.model}":`, itemErr);
                        skipped++;
                    }
                    if ((i + 1) % 10 === 0) await yieldToBrowser();
                }

                await saveFile('post.txt', postText);
                if (useZip) {
                    props.onProgress('Compressing images into ZIP...');
                    const blob = await zip.generateAsync({ type: 'blob' });
                    saveAs(blob, `Post-Generation-${new Date().toISOString().slice(0, 10)}.zip`);
                }
                if (skipped > 0) console.warn(`Generation complete. ${skipped} item(s) skipped.`);
                props.onProgress('Done!');
            },
        }));

        return null;
    }
);
