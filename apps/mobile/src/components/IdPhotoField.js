import { useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { api } from '../lib/api';
import { colors, radius } from '../lib/theme';
import { Button, Label, Muted } from './ui';

/**
 * Photo recto ou verso de la pièce d'identité.
 * L'image est redimensionnée (1600 px) et compressée avant envoi pour économiser la data mobile,
 * puis téléversée immédiatement : `onUploaded(key)` reçoit la clé de stockage.
 */
export function IdPhotoField({ label, uploadedKey, onUploaded, uploader = api.uploadIdPhoto, aspectRatio = 1.58, remoteUrl = null }) {
  const [uri, setUri] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function take(fromLibrary) {
    setError(null);
    const perm = fromLibrary ? await ImagePicker.requestMediaLibraryPermissionsAsync() : await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError('Autorisation refusée');
      return;
    }
    // base64 demandé directement au sélecteur : fiable sur toutes les plateformes,
    // même si le redimensionnement (ci-dessous) n'est pas disponible.
    const opts = { mediaTypes: ['images'], quality: 0.6, allowsEditing: true, base64: true };
    const res = fromLibrary ? await ImagePicker.launchImageLibraryAsync(opts) : await ImagePicker.launchCameraAsync(opts);
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      const asset = res.assets[0];
      let out = { uri: asset.uri, base64: asset.base64 || null };
      // Réduction facultative et défensive : si l'outil de redimensionnement est
      // indisponible dans cette version d'Expo, on garde l'image d'origine du sélecteur.
      try {
        if (asset.width > 1600 && typeof manipulateAsync === 'function') {
          const small = await manipulateAsync(asset.uri, [{ resize: { width: 1600 } }], { compress: 0.7, format: SaveFormat.JPEG, base64: true });
          out = { uri: small.uri, base64: small.base64 || out.base64 };
        }
      } catch {
        // on conserve l'image d'origine (asset)
      }
      // base64 si disponible (web + natif fiables) ; sinon l'URI (envoi multipart natif).
      const key = await uploader(out.base64 ? { base64: out.base64, uri: out.uri } : out.uri);
      setUri(out.uri);
      onUploaded(key);
    } catch (e) {
      setError(e?.message ?? 'Échec de l’envoi de la photo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: 8, flex: 1 }}>
      <Label>{label}</Label>
      {uri || remoteUrl ? (
        <Image source={{ uri: uri || remoteUrl }} style={{ width: '100%', aspectRatio, borderRadius: radius.md, backgroundColor: colors.line }} accessibilityLabel={label} />
      ) : (
        <View style={{ width: '100%', aspectRatio, borderRadius: radius.md, borderWidth: 2, borderStyle: 'dashed', borderColor: uploadedKey ? colors.ok : colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Muted>{uploadedKey ? '✓ Enregistrée' : 'Aucune photo'}</Muted>
        </View>
      )}
      <Button title={uri || uploadedKey ? 'Reprendre' : 'Photographier'} variant="secondary" onPress={() => take(false)} loading={busy} style={{ minHeight: 44 }} />
      <Button title="Galerie" variant="secondary" onPress={() => take(true)} disabled={busy} style={{ minHeight: 40 }} />
      {error ? <Muted style={{ color: colors.danger }}>{error}</Muted> : null}
    </View>
  );
}
