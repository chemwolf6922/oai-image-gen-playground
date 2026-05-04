<!-- To AI: DO NOT modify. This is written by human as the feature request. -->

I want to build a simple pure client side image generation web app that leverages the [open ai image generation api](https://developers.openai.com/api/docs/guides/image-generation?api=image&lang=javascript).

However, the actual model is from Azure OpenAI. Which means:
1. A different url.
2. Potentially incompatible API.

I want you to first validate if the openai api is valid with the aoai deployment. You can source the file AI_DO_NOT_READ_SET_KEY.sh to set the variable AOAI_TEST_URL and AOAI_TEST_KEY. NEVER!!! read that file or the envs so the sensitive data does not get into your context (and be uploaded to a server).


If that works. Start building the web app. (If not, we need to somehow figure out how the aoai api works with the garbage Microsoft documentation.)

* Use next.js. (pure static mode)
* The app will be deployed to github.io as pure static files. With https context.
* The app should store all it's user data locally with the browser's storage api.
* When the user access the app with no model configured, the app should prompt the user to open model setup dialog and configure the model. 
    - The dialog should be in the middle of the screen, and blur the the rest as background.
* For the image generation, the user inputs are:
    - The prompt
    - A reference image (optional), if provided, use the edit image api. If the api allows multiple reference image, that should be supported as well.
    - Size (square, landscape, portrait), default to square.
    - Quality (low, medium, high), default to medium.
* Always use png output format.
* Use the stream option to show the progress, as the full generation will be slow.
* The app should allow the user to create a new session. Store the old sessions. And allow the user to go back to a session.
* From an old session, the user can change the settings and optionally use the generation result as (one of, if supported by api) the reference image. Once the user hit generation, a new session should be created with these new generation parameters. The saved old session should remain unchanged.
