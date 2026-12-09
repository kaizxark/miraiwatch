import HomeCardRow from "@/components/HomeCardRow";
import { getHomeSecondaryCatalog } from "@/lib/anime-api";

export default async function DeferredHomeRows() {
  const { popular, topRated } = await getHomeSecondaryCatalog();

  return (
    <>
      <HomeCardRow
        title="The anime everyone's watching this week"
        subtitle="Most popular series and fan favorites."
        items={popular}
      />
      <HomeCardRow
        title="Our most acclaimed anime"
        subtitle="Highest-rated classics and modern masterpieces."
        items={topRated}
      />
    </>
  );
}
