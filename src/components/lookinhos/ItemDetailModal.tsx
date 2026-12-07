import { Image } from 'expo-image';
import { ComponentProps, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import {
  useDeleteWardrobeItem,
  useReprocessWardrobeItem,
  useUpdateWardrobeItem,
  wardrobeImageUrl,
} from '../../hooks/wardrobe';
import { CATEGORY_LABEL, confirmDestructive } from '../../lib/lookinhos';
import { WARDROBE_CATEGORIES, WardrobeCategory, WardrobeItem } from '../../lib/supabase';
import DraggableModal from '../DraggableModal';

const FORMALITY = ['Casa', 'Casual', 'Arrumada', 'Chique', 'Gala'];

/** TextInput que salva ao sair do campo. onEndEditing não existe no navegador e fechar a
 *  gaveta com o campo focado não dispara blur, então também salva ao desmontar. */
function EditableText({ value, onSave, ...props }: { value: string; onSave: (v: string) => void } & ComponentProps<typeof TextInput>) {
  const [text, setText] = useState(value);
  const commit = () => text.trim() !== value && onSave(text.trim());
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => () => { latest.current(); }, []);
  const dirty = text.trim() !== value;
  return (
    <View className={props.multiline ? 'gap-2' : 'flex-1 flex-row items-center gap-2'}>
      <TextInput {...props} value={text} onChangeText={setText} onBlur={commit} placeholderTextColor="#9E6B47" />
      {/* some sozinho quando o valor salvo volta do servidor */}
      {dirty && (
        <TouchableOpacity onPress={commit} className="self-end rounded-full bg-primary px-3 py-1">
          <Text className="text-xs font-bold text-white">Salvar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/** Linha "rótulo | valor" editável. */
function Field({ label, value, onSave, multiline }: {
  label: string; value: string; onSave: (v: string) => void; multiline?: boolean;
}) {
  return (
    <View className={multiline ? 'gap-1 py-2' : 'flex-row items-center gap-3 py-2'}>
      <Text className={`text-xs font-bold uppercase tracking-wide text-text-secondary ${multiline ? '' : 'w-20'}`}>{label}</Text>
      <EditableText
        value={value}
        onSave={onSave}
        multiline={multiline}
        placeholder="—"
        className={`flex-1 text-base text-text-light ${multiline ? 'leading-6' : ''}`}
      />
    </View>
  );
}

interface ItemDetailModalProps {
  item: WardrobeItem | null;
  onClose: () => void;
}

export default function ItemDetailModal({ item, onClose }: ItemDetailModalProps) {
  const update = useUpdateWardrobeItem();
  const reprocess = useReprocessWardrobeItem();
  const remove = useDeleteWardrobeItem();
  // estado zera sozinho ao trocar de peça: os pais renderizam com key={item.id}
  const [showOriginal, setShowOriginal] = useState(false);
  const [picking, setPicking] = useState(false);
  const [note, setNote] = useState('');
  // mudou nome/material/descrição: a imagem só acompanha se refizer, então destaca o botão
  const [edited, setEdited] = useState(false);

  if (!item) return <DraggableModal visible={false} onClose={onClose}>{null}</DraggableModal>;

  const processing = item.status === 'processing';
  const hasGenerated = !!item.image_path && item.image_path !== item.raw_path;
  const shownPath = showOriginal || !item.image_path ? item.raw_path : item.image_path;
  const save = (changes: Partial<WardrobeItem>) => {
    update.mutate({ id: item.id, ...changes });
    setEdited(true);
  };

  const retry = (hq: boolean, pick?: WardrobeCategory, adjust?: string) => {
    reprocess.mutate({ id: item.id, hq, pick, note: adjust });
    onClose();
  };

  const confirmDelete = () =>
    confirmDestructive('Apagar peça?', 'Ela sai do armário e dos looks.', 'Apagar', () => { remove.mutate(item); onClose(); });

  return (
    <DraggableModal visible onClose={onClose}>
      <ScrollView className="px-6" contentContainerClassName="gap-4 pb-4">
        {/* maxWidth: no computador a largura toda deixava a foto com a altura da tela */}
        <View className="aspect-square w-full items-center justify-center self-center rounded-2xl bg-white shadow-soft" style={{ maxWidth: 420 }}>
          <Image
            source={{ uri: wardrobeImageUrl(shownPath) }}
            style={{ width: '90%', height: '90%' }}
            contentFit="contain"
            cachePolicy="disk"
            transition={200}
          />
          {processing && <Text className="absolute bottom-3 text-xs font-bold text-text-secondary">arrumando ✨</Text>}
        </View>

        {hasGenerated && (
          <View className="flex-row self-center rounded-full bg-card-light p-1 shadow-soft">
            {['Catálogo', 'Original'].map((label, i) => {
              const active = showOriginal === (i === 1);
              return (
                <TouchableOpacity
                  key={label}
                  onPress={() => setShowOriginal(i === 1)}
                  className={`rounded-full px-4 py-1.5 ${active ? 'bg-primary' : ''}`}
                >
                  <Text className={`text-sm font-bold ${active ? 'text-white' : 'text-text-secondary'}`}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <EditableText
          value={item.name ?? ''}
          onSave={(v) => v && save({ name: v })}
          placeholder="Nome da peça"
          className="flex-1 text-2xl font-bold text-text-light"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0" contentContainerClassName="items-center gap-2">
          {WARDROBE_CATEGORIES.map((cat) => {
            const active = item.category === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => !active && update.mutate({ id: item.id, category: cat })}
                className={`rounded-full px-3 py-1.5 ${active ? 'bg-primary' : 'bg-card-light'}`}
              >
                <Text className={`text-sm font-bold ${active ? 'text-white' : 'text-text-secondary'}`}>
                  {CATEGORY_LABEL[cat]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* o que a IA entendeu; tudo editável e usado pela estilista */}
        <View className="rounded-2xl bg-card-light px-4 py-2 shadow-soft">
          <Field
            label="Cores"
            value={item.colors?.join(', ') ?? ''}
            onSave={(v) => save({ colors: v.split(',').map((c) => c.trim()).filter(Boolean) })}
          />
          <Field label="Marca" value={item.brand ?? ''} onSave={(v) => save({ brand: v || null })} />
          <Field label="Material" value={item.material ?? ''} onSave={(v) => save({ material: v || null })} />
          <Field label="Estampa" value={item.pattern ?? ''} onSave={(v) => save({ pattern: v || null })} />
          <View className="gap-2 py-2">
            <Text className="text-xs font-bold uppercase tracking-wide text-text-secondary">Estilo</Text>
            <View className="flex-row flex-wrap gap-1.5">
              {FORMALITY.map((label, i) => {
                const active = item.formality === i + 1;
                return (
                  <TouchableOpacity
                    key={label}
                    onPress={() => !active && save({ formality: i + 1 })}
                    className={`items-center justify-center rounded-full px-3 py-1.5 ${active ? 'bg-primary' : 'bg-background-light'}`}
                  >
                    <Text numberOfLines={1} className={`text-center text-xs font-bold ${active ? 'text-white' : 'text-text-secondary'}`}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <Field
            label="Descrição"
            multiline
            value={item.description ?? ''}
            onSave={(v) => save({ description: v || null })}
          />
        </View>
        {item.status === 'error' && (
          <Text className="text-sm text-red-500">A IA não conseguiu arrumar essa foto. Tenta de novo ou usa a original.</Text>
        )}
        {edited && !processing && item.status !== 'error' && (
          <View className="flex-row items-center gap-2 rounded-2xl bg-primary/10 px-4 py-3">
            <Text className="text-base">👇</Text>
            <Text className="flex-1 text-sm font-bold text-text-light">
              Mudanças salvas! Toca em "Refazer imagem" pra foto acompanhar o que você escreveu.
            </Text>
          </View>
        )}

        <View className="flex-row gap-3">
          <TouchableOpacity
            disabled={processing}
            onPress={() => retry(item.status !== 'error')}
            className={`min-h-[52px] flex-1 items-center justify-center rounded-2xl px-3 py-3 shadow-soft ${edited ? 'bg-primary' : 'bg-button-light'}`}
            style={{ opacity: processing ? 0.5 : 1 }}
          >
            <Text className={`text-center font-bold ${edited ? 'text-white' : 'text-text-light'}`}>
              {item.status === 'error' ? 'Tentar de novo' : '✨ Refazer imagem'}
            </Text>
          </TouchableOpacity>
          {item.image_path !== item.raw_path && (
            <TouchableOpacity
              disabled={processing}
              onPress={() => update.mutate({ id: item.id, image_path: item.raw_path, status: 'ready', error: null })}
              className="min-h-[52px] flex-1 items-center justify-center rounded-2xl bg-card-light px-3 py-3 shadow-soft"
              style={{ opacity: processing ? 0.5 : 1 }}
            >
              <Text className="text-center font-bold text-text-light">Usar a original</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* correção livre pra IA refazer a imagem ("é poliamida lisa, não canelada") */}
        {!processing && (
          <View className="gap-2 rounded-2xl bg-card-light p-3 shadow-soft">
            <Text className="text-sm font-bold text-text-secondary">A imagem ficou diferente da peça?</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={500}
              placeholder="Ex: é poliamida lisa e brilhante, não canelada"
              placeholderTextColor="#9E6B47"
              className="min-h-[44px] rounded-xl bg-background-light px-3 py-2 text-base text-text-light"
            />
            <TouchableOpacity
              disabled={!note.trim()}
              onPress={() => retry(false, undefined, note.trim())}
              className="items-center rounded-xl bg-primary py-2.5"
              style={{ opacity: note.trim() ? 1 : 0.5 }}
            >
              <Text className="font-bold text-white">Refazer com esse ajuste</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* foto com a pessoa vestida pode ter várias peças: deixa escolher qual a IA deveria ter pegado */}
        {!processing && (picking ? (
          <View className="gap-2 rounded-2xl bg-card-light p-3 shadow-soft">
            <Text className="text-sm font-bold text-text-secondary">Qual peça era pra pegar?</Text>
            <View className="flex-row flex-wrap gap-2">
              {WARDROBE_CATEGORIES.map((cat) => (
                <TouchableOpacity key={cat} onPress={() => retry(false, cat)} className="rounded-full bg-background-light px-3 py-1.5">
                  <Text className="text-sm font-bold text-text-secondary">{CATEGORY_LABEL[cat]}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={() => setPicking(true)} className="items-center py-1">
            <Text className="text-sm font-bold text-text-secondary underline">Pegou a peça errada?</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity onPress={confirmDelete} className="items-center py-2">
          <Text className="text-sm font-bold text-red-500/80">Apagar peça</Text>
        </TouchableOpacity>
      </ScrollView>
    </DraggableModal>
  );
}
