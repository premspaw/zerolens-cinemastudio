import os
import sys

# Point to Google Cloud service account credentials
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = os.path.abspath("new-zerolens-api.json")

print("--- PING TEST: ANTHROPIC CLAUDE ON VERTEX AI ---")
print(f"Project ID: new-zerolens-api")
print(f"Credentials File: {os.environ['GOOGLE_APPLICATION_CREDENTIALS']}")

try:
    from anthropic import AnthropicVertex
    print("Anthropic SDK loaded successfully.")
except Exception as e:
    print(f"Failed to import Anthropic SDK: {e}")
    sys.exit(1)

client = AnthropicVertex(
    project_id="new-zerolens-api",
    region="global",
)

print("Sending stream request to model 'claude-sonnet-5'...")

try:
    with client.messages.stream(
        model="claude-sonnet-5",
        max_tokens=1024,
        messages=[
            {
                "role": "user",
                "content": "Hello Claude! This is an automated live ping test from ZeroLens. Please confirm you are online in 2 sentences.",
            },
        ],
    ) as stream:
        print("Response stream received:")
        for text in stream.text_stream:
            print(text, end="", flush=True)
    print("\n✅ PING TEST PASSED!")
except Exception as err:
    print(f"\n❌ PING FAILED with error:\n{type(err).__name__}: {err}")

