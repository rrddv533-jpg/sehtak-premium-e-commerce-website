"use client";
export const PrintBar = ({ label, print }: { label: string; print: string }) => <div className="no-print mb-5 flex items-center justify-between"><b>{label}</b><button type="button" className="b b-main" onClick={() => window.print()}>{print}</button></div>;
