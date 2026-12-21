import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "react-email";

export function InvitationEmail(props: {
  organizationName: string;
  inviterName: string;
  roleLabel: string;
  url: string;
  expiresInDays: number;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>Join {props.organizationName} on Consentra</Preview>
      <Body style={{ backgroundColor: "#fafaf7", fontFamily: "Arial, sans-serif" }}>
        <Container style={{ padding: "32px", color: "#0a0b0f" }}>
          <Heading as="h1" style={{ fontSize: "20px" }}>
            Join {props.organizationName} on Consentra
          </Heading>
          <Text>
            {props.inviterName} invited you as {props.roleLabel}. Sign in with the Google account
            for this email address to accept.
          </Text>
          <Button
            href={props.url}
            style={{
              backgroundColor: "#4f46e5",
              color: "#ffffff",
              padding: "12px 20px",
              borderRadius: "8px",
            }}
          >
            Accept invitation
          </Button>
          <Text style={{ color: "#5b5d66", fontSize: "12px" }}>
            The link expires in {props.expiresInDays} days. If you were not expecting it, ignore
            this email.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
