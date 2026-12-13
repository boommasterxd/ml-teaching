function serialize(data: Readonly<Record<string, unknown>>) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') };
}
export default function JsonLd({ data }: { data: Readonly<Record<string, unknown>> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={serialize(data)} />;
}
