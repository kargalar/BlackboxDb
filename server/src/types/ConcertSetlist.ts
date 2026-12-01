import { Field, InputType, Int, ObjectType } from "type-graphql";

@ObjectType()
@InputType("ConcertSetlistItemInput")
export class ConcertSetlistItem {
  @Field(() => Int, { nullable: true })
  order?: number;

  @Field(() => String)
  title!: string;

  @Field(() => String, { nullable: true })
  note?: string | null;

  @Field(() => Boolean, { nullable: true })
  isEncore?: boolean;
}
