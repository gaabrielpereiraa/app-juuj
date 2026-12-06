import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GameHeader from '../../components/games/GameHeader';
import GameHubCard from '../../components/games/GameHubCard';
import AddItemSheet from '../../components/lookinhos/AddItemSheet';
import ItemDetailModal from '../../components/lookinhos/ItemDetailModal';
import ItemTile from '../../components/lookinhos/ItemTile';
import { useDeleteWardrobeItem, useSavedLooks, useWardrobeItems } from '../../hooks/wardrobe';
import { CATEGORY_LABEL, confirmDestructive } from '../../lib/lookinhos';
import { WARDROBE_CATEGORIES, WardrobeCategory } from '../../lib/supabase';

const COLUMNS_KEY = 'lookinhos:columns';
const COLUMN_OPTIONS = [2, 3, 4];

export default function LookinhosScreen() {
  const router = useRouter();
  const { data: items = [], isLoading } = useWardrobeItems();
  const { data: looks = [] } = useSavedLooks();
  const remove = useDeleteWardrobeItem();
  const [category, setCategory] = useState<WardrobeCategory | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [columns, setColumns] = useState(3);

  useEffect(() => {
    AsyncStorage.getItem(COLUMNS_KEY).then((v) => v && setColumns(Number(v))).catch(() => {});
  }, []);
  const pickColumns = (n: number) => {
    setColumns(n);
    AsyncStorage.setItem(COLUMNS_KEY, String(n)).catch(() => {});
  };

  // só mostra chips de categorias que têm peça, na ordem fixa
  const counts = useMemo(() => {
    const c = new Map<WardrobeCategory, number>();
    for (const i of items) if (i.category) c.set(i.category, (c.get(i.category) ?? 0) + 1);
    return WARDROBE_CATEGORIES.filter((cat) => c.has(cat)).map((cat) => ({ cat, n: c.get(cat)! }));
  }, [items]);

  // peças ainda sem categoria (processando) aparecem em "Tudo"
  const visible = category ? items.filter((i) => i.category === category) : items;
  const selected = items.find((i) => i.id === selectedId) ?? null;

  const header = (
    <View className="gap-4 pb-2">
      <GameHubCard
        title="O que eu visto hoje?"
        subtitle="Pergunta pra sua estilista"
        icon="sparkles"
        onPress={() => router.push('/lookinhos/estilista')}
      />
      <GameHubCard
        title="Looks salvos"
        subtitle={looks.length ? `${looks.length} look${looks.length > 1 ? 's' : ''} guardadinho${looks.length > 1 ? 's' : ''}` : 'Os looks que você favoritar'}
        icon="heart"
        onPress={() => router.push('/lookinhos/salvos')}
      />

      {items.length > 0 && (
        <View className="flex-row items-center justify-end gap-1">
          <Ionicons name="grid-outline" size={16} color="#9E6B47" />
          {COLUMN_OPTIONS.map((n) => (
            <TouchableOpacity
              key={n}
              onPress={() => pickColumns(n)}
              className={`h-8 w-8 items-center justify-center rounded-full ${columns === n ? 'bg-primary' : 'bg-card-light'}`}
              accessibilityLabel={`${n} por linha`}
            >
              <Text className={`text-sm font-bold ${columns === n ? 'text-white' : 'text-text-secondary'}`}>{n}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {counts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0" contentContainerClassName="items-center gap-2">
          {[{ cat: null, n: items.length }, ...counts].map(({ cat, n }) => {
            const active = category === cat;
            return (
              <TouchableOpacity
                key={cat ?? 'all'}
                onPress={() => setCategory(cat)}
                className={`rounded-full px-4 py-2 ${active ? 'bg-primary' : 'bg-card-light'}`}
              >
                <Text className={`text-sm font-bold ${active ? 'text-white' : 'text-text-secondary'}`}>
                  {cat ? CATEGORY_LABEL[cat] : 'Tudo'} {n}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );

  const empty = isLoading ? (
    <ActivityIndicator className="mt-16" size="large" color="#f47b25" />
  ) : (
    <View className="mt-16 items-center gap-3 px-8">
      <Ionicons name="shirt-outline" size={56} color="#FFAC81" />
      <Text className="text-center text-base text-text-secondary">
        Seu armário tá vazio 👀{'\n'}Tira foto das suas roupas que a mágica acontece
      </Text>
      <TouchableOpacity onPress={() => setAdding(true)} className="mt-2 rounded-2xl bg-primary px-6 py-3 shadow-md">
        <Text className="font-bold text-white">Adicionar peça</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background-light" edges={['top']}>
      <GameHeader title="Lookinhos" />

      <FlatList
        key={columns} // FlatList não aceita trocar numColumns sem remontar
        data={visible}
        keyExtractor={(i) => i.id}
        numColumns={columns}
        extraData={menuId}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerClassName="px-4 pb-28"
        columnWrapperClassName="gap-3"
        ItemSeparatorComponent={() => <View className="h-3" />}
        renderItem={({ item }) => (
          <View className="flex-1" style={{ maxWidth: `${100 / columns}%`, zIndex: menuId === item.id ? 10 : 0 }}>
            <ItemTile
              item={item}
              showName={columns < 4}
              onPress={() => setSelectedId(item.id)}
            />
            <TouchableOpacity
              onPress={() => setMenuId(menuId === item.id ? null : item.id)}
              hitSlop={8}
              className="absolute right-1.5 top-1.5 h-7 w-7 items-center justify-center rounded-full bg-white/80"
              accessibilityLabel="Opções da peça"
            >
              <Ionicons name="ellipsis-horizontal" size={16} color="#9E6B47" />
            </TouchableOpacity>
            {menuId === item.id && (
              <View className="absolute right-10 top-1.5 overflow-hidden rounded-xl bg-white shadow-lg">
                <TouchableOpacity
                  onPress={() => { setMenuId(null); setSelectedId(item.id); }}
                  className="flex-row items-center gap-2 px-3 py-2"
                >
                  <Ionicons name="create-outline" size={16} color="#9E6B47" />
                  <Text className="text-sm font-bold text-text-light">Editar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setMenuId(null);
                    confirmDestructive('Apagar peça?', 'Ela sai do armário e dos looks.', 'Apagar', () => remove.mutate(item));
                  }}
                  className="flex-row items-center gap-2 px-3 py-2"
                >
                  <Ionicons name="trash-outline" size={16} color="#ef4444" />
                  <Text className="text-sm font-bold text-red-500">Apagar</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      />

      {items.length > 0 && (
        <TouchableOpacity
          onPress={() => setAdding(true)}
          activeOpacity={0.85}
          className="absolute bottom-8 right-6 h-16 w-16 items-center justify-center rounded-full bg-primary shadow-lg"
          accessibilityLabel="Adicionar peça"
        >
          <Ionicons name="add" size={34} color="#fff" />
        </TouchableOpacity>
      )}

      <AddItemSheet visible={adding} onClose={() => setAdding(false)} />
      <ItemDetailModal key={selected?.id} item={selected} onClose={() => setSelectedId(null)} />
    </SafeAreaView>
  );
}
