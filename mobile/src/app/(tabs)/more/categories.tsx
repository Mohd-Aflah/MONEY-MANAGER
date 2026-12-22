import { useState } from "react";
import { Stack, router } from "expo-router";
import type { CategoryType } from "@shared/types";
import { useData } from "@/lib/store";
import { Button, HeaderButton, IconBadge, List, ListItem, Screen, Segmented } from "@/components/ui";

export default function Categories() {
  const d = useData();
  const [type, setType] = useState<CategoryType>("expense");
  const list = d.categories.filter((c) => c.type === type);
  const count = (id: string) => d.transactions.filter((x) => x.categoryId === id).length;
  return (
    <>
      <Stack.Screen options={{ title: "Categories", headerRight: () => <HeaderButton icon="add" label="New category" onPress={() => router.push({ pathname: "/category-form", params: { type } })} /> }} />
      <Screen>
        <Segmented value={type} onChange={setType} options={[{ value: "expense", label: "Spending" }, { value: "income", label: "Income" }]} />
        <List>
          {list.map((c) => (
            <ListItem key={c.id} title={c.name} subtitle={`${count(c.id)} transactions`} left={<IconBadge icon={c.icon} color={c.color} size={34} />} chevron onPress={() => router.push({ pathname: "/category-form", params: { id: c.id } })} />
          ))}
        </List>
        <Button title={`New ${type === "expense" ? "spending" : "income"} category`} icon="add" variant="secondary" onPress={() => router.push({ pathname: "/category-form", params: { type } })} />
      </Screen>
    </>
  );
}
