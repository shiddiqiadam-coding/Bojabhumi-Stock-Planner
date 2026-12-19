export const EMPTY_PRODUK = { id: '', nama: '', jenis: 'sachet', harga: '' };
export const produkTableWrapStyle = {
  width: '100%',
  overflowX: 'auto',
  maxHeight: '360px',
  overflowY: 'auto',
  marginBottom: '12px',
};
export const produkTableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: '0.9rem',
};
export const produkCellStyle = {
  padding: '8px 12px',
  textAlign: 'left',
  borderBottom: '1px solid rgba(148, 163, 184, 0.25)',
  whiteSpace: 'nowrap',
};
export const produkNumCellStyle = {
  ...produkCellStyle,
  textAlign: 'right',
  fontVariantNumeric: 'tabular-nums',
};
export const produkFormGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
  gap: '10px',
  alignItems: 'center',
};
export const editHargaCardStyle = {
  marginTop: '12px',
  padding: '12px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.35)',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};
export const editHargaFieldStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  maxWidth: '280px',
};
export const editHargaActionsStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
};
export const resepCardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};
export const resepMetaStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px',
  fontSize: '0.9rem',
  opacity: 0.85,
};
export const resepHintStyle = {
  margin: 0,
  fontSize: '0.85rem',
  opacity: 0.8,
};
export const resepHeaderRowStyle = {
  display: 'grid',
  gridTemplateColumns: 'minmax(180px, 1.8fr) minmax(110px, 140px) auto',
  gap: '10px',
  padding: '0 10px',
  fontSize: '0.8rem',
  fontWeight: 600,
  opacity: 0.75,
};
export const resepListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};
export const resepRowStyle = {
  display: 'grid',
  gridTemplateColumns: 'minmax(180px, 1.8fr) minmax(110px, 140px) auto',
  gap: '10px',
  alignItems: 'center',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid rgba(148, 163, 184, 0.22)',
};
export const resepControlStyle = {
  width: '100%',
  minWidth: 0,
};
export const resepTotalsStyle = {
  fontVariantNumeric: 'tabular-nums',
  fontWeight: 600,
  paddingTop: '4px',
};
export const resepFooterStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  marginTop: '4px',
};
export const resepActionsStyle = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  marginLeft: 'auto',
};