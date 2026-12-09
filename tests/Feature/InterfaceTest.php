<?php

namespace Tests\Feature;

use Tests\TestCase;

class InterfaceTest extends TestCase
{
    private string $html;

    protected function setUp(): void
    {
        parent::setUp();

        $this->html = $this->withoutVite()->get('/')->assertOk()->getContent();
    }

    public function test_every_icon_used_is_in_the_sprite(): void
    {
        preg_match_all('/<use href="#(i-[a-z]+)"/', $this->html, $used);
        preg_match_all('/<symbol id="(i-[a-z]+)"/', $this->html, $defined);

        $this->assertNotEmpty($used[1]);
        $this->assertSame([], array_values(array_diff($used[1], $defined[1])));
    }

    public function test_every_button_has_an_accessible_name(): void
    {
        preg_match_all('#<button\b((?:"[^"]*"|[^>"])*)>(.*?)</button>#s', $this->html, $buttons, PREG_SET_ORDER);

        $this->assertNotEmpty($buttons);
        foreach ($buttons as [$button, $attributes, $content]) {
            $named = str_contains($attributes, 'aria-label')
                || trim(strip_tags($content)) !== ''
                || str_contains($content, 'x-text');

            $this->assertTrue($named, "Unnamed button: {$button}");
        }
    }

    public function test_the_note_title_is_not_a_heading(): void
    {
        $this->assertStringContainsString('<div id="title"', $this->html);
        // The page's one h1 belongs to the content under the editor.
        $this->assertSame(1, substr_count($this->html, '<h1'));
        $this->assertGreaterThan(strpos($this->html, '<section id="about"'), strpos($this->html, '<h1'));
    }

    public function test_the_page_has_no_welcome_card_or_greeting(): void
    {
        $response = $this->get('/')->assertOk();

        foreach (['id="welcome"', 'welcomeWrap', 'Welcome to your notepad', 'Good morning', 'Good evening', 'dismissWelcome'] as $text) {
            $response->assertDontSee($text, false);
        }
    }
}
