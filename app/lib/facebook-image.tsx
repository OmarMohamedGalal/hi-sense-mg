import { ImageResponse } from 'next/og';
import type { StoreProduct } from './types';

/**
 * Server-rendered catalog card (1080x1350) for Facebook photo posts.
 * Latin/model text only: Satori (next/og) does not shape Arabic correctly
 * without an embedded Arabic font, so the Arabic copy lives in the caption.
 */
export async function renderCatalogPng(products: StoreProduct[]): Promise<Buffer> {
    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');
    const top = [...laptops].sort((a, b) => Number(b.price) - Number(a.price)).slice(0, 6);
    const minLaptop = laptops.length ? Math.min(...laptops.map((p) => Number(p.price))) : 0;

    const response = new ImageResponse(
        (
            <div
                style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: '#0B0F14',
                    color: '#E6EDF3',
                    padding: 64,
                    fontFamily: 'sans-serif',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                    <div
                        style={{
                            width: 72,
                            height: 72,
                            borderRadius: 18,
                            backgroundColor: '#5EF2C2',
                            color: '#0B0F14',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 40,
                            fontWeight: 800,
                        }}
                    >
                        H
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <div style={{ fontSize: 52, fontWeight: 800 }}>Hi-sense MG</div>
                        <div style={{ fontSize: 28, color: '#8B98A5' }}>Used laptops &amp; PC parts — Heliopolis, Cairo</div>
                    </div>
                </div>

                <div style={{ display: 'flex', gap: 20, marginTop: 44 }}>
                    {[
                        { label: 'Products', value: String(products.length), color: '#5EF2C2' },
                        { label: 'Laptops', value: String(laptops.length), color: '#6AA9FF' },
                        { label: 'PC parts', value: String(pcs.length), color: '#E6EDF3' },
                    ].map((s) => (
                        <div
                            key={s.label}
                            style={{
                                flex: 1,
                                display: 'flex',
                                flexDirection: 'column',
                                backgroundColor: '#111827',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: 20,
                                padding: '24px 28px',
                            }}
                        >
                            <div style={{ fontSize: 56, fontWeight: 800, color: s.color }}>{s.value}</div>
                            <div style={{ fontSize: 26, color: '#8B98A5' }}>{s.label}</div>
                        </div>
                    ))}
                </div>

                <div style={{ fontSize: 32, fontWeight: 700, marginTop: 44, marginBottom: 16 }}>
                    Featured laptops{minLaptop ? ` — from ${minLaptop.toLocaleString('en-US')} EGP` : ''}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {top.map((p) => (
                        <div
                            key={p.id}
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                backgroundColor: '#111827',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: 16,
                                padding: '20px 28px',
                            }}
                        >
                            <div style={{ fontSize: 32, fontWeight: 600 }}>{p.model}</div>
                            <div style={{ fontSize: 32, fontWeight: 800, color: '#5EF2C2' }}>
                                {Number(p.price).toLocaleString('en-US')} EGP
                            </div>
                        </div>
                    ))}
                </div>

                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 34, fontWeight: 700, color: '#6AA9FF' }}>hi-sense-mg.vercel.app</div>
                    <div style={{ fontSize: 32, color: '#E6EDF3' }}>+20 100 586 2727</div>
                </div>
            </div>
        ),
        { width: 1080, height: 1350 }
    );
    return Buffer.from(await response.arrayBuffer());
}
